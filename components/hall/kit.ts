import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// 场景与角色共用的工具：卡通材质、描边、几何体合并、碰撞

// 日系插画的二阶明暗：暗部不压得太黑，保持画面通透
let gradient: THREE.DataTexture | null = null
export function toonGradient() {
  if (gradient) return gradient
  const data = new Uint8Array([150, 150, 150, 255, 214, 214, 214, 255, 255, 255, 255, 255])
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat)
  gradient.minFilter = THREE.NearestFilter
  gradient.magFilter = THREE.NearestFilter
  gradient.needsUpdate = true
  return gradient
}

const matCache = new Map<string, THREE.MeshToonMaterial>()
export function toon(color: string) {
  let m = matCache.get(color)
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: toonGradient() })
    matCache.set(color, m)
  }
  return m
}

// 描边：略微放大的背面壳，画出插画式的深色轮廓线
const outlineMat = new Map<string, THREE.MeshBasicMaterial>()
export function outlineMaterial(color = '#5a3f36') {
  let m = outlineMat.get(color)
  if (!m) outlineMat.set(color, (m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide })))
  return m
}

export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  draw(cv.getContext('2d')!)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

export const shade = (hex: string, k: number) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString()

export const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif'

function prepare(src: THREE.BufferGeometry) {
  const g = src.index ? src.toNonIndexed() : src.clone()
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k)
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
  if (!g.attributes.normal) g.computeVertexNormals()
  g.clearGroups()
  return g
}

// 描边壳：以包围盒中心向外放大，每个方向多出 t（对凸形状效果最好）
function shell(src: THREE.BufferGeometry, t: number) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', src.attributes.position.clone())
  g.computeBoundingBox()
  const bb = g.boundingBox!
  const c = bb.getCenter(new THREE.Vector3())
  const s = bb.getSize(new THREE.Vector3())
  const f = (v: number) => (v < 0.02 ? 1 : (v + 2 * t) / v)
  g.translate(-c.x, -c.y, -c.z)
  g.scale(f(s.x), f(s.y), f(s.z))
  g.translate(c.x, c.y, c.z)
  return g
}

export type OutlineOpt = { material: THREE.Material; thickness: number } | null

/**
 * 把 meshes 按材质合并成少量网格挂到 parent 下，大幅减少绘制次数。
 * userData.noOutline 的网格不生成描边；返回新生成的几何体，便于释放。
 */
export function mergeMeshes(parent: THREE.Object3D, meshes: THREE.Mesh[], outline: OutlineOpt) {
  parent.updateMatrixWorld(true)
  const inv = new THREE.Matrix4().copy(parent.matrixWorld).invert()
  const groups = new Map<string, { mat: THREE.Material; cast: boolean; geos: THREE.BufferGeometry[] }>()
  const lines: THREE.BufferGeometry[] = []
  const m4 = new THREE.Matrix4()
  for (const m of meshes) {
    const local = m4.multiplyMatrices(inv, m.matrixWorld)
    const g = prepare(m.geometry)
    const mat = m.material as THREE.Material
    if (outline && !m.userData.noOutline && !mat.transparent) lines.push(shell(g, outline.thickness).applyMatrix4(local))
    g.applyMatrix4(local)
    const key = `${mat.uuid}|${m.castShadow ? 1 : 0}`
    let entry = groups.get(key)
    if (!entry) groups.set(key, (entry = { mat, cast: m.castShadow, geos: [] }))
    entry.geos.push(g)
    m.removeFromParent()
  }
  const out: THREE.BufferGeometry[] = []
  for (const { mat, cast, geos } of groups.values()) {
    const merged = mergeGeometries(geos, false)
    for (const g of geos) g.dispose()
    if (!merged) continue
    const mesh = new THREE.Mesh(merged, mat)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    parent.add(mesh)
    out.push(merged)
  }
  if (outline && lines.length) {
    const merged = mergeGeometries(lines, false)
    for (const g of lines) g.dispose()
    if (merged) {
      const mesh = new THREE.Mesh(merged, outline.material)
      mesh.userData.outline = true
      parent.add(mesh)
      out.push(merged)
    }
  }
  return out
}

/** 收集子树里的静态网格（跳过 userData.dynamic 的分支） */
export function staticMeshes(root: THREE.Object3D) {
  const list: THREE.Mesh[] = []
  const walk = (o: THREE.Object3D) => {
    if (o.userData.dynamic) return
    if ((o as THREE.Mesh).isMesh) list.push(o as THREE.Mesh)
    for (const c of o.children) walk(c)
  }
  for (const c of root.children) walk(c)
  return list
}

// 静态碰撞体：XZ 平面上的矩形或圆
export type Collider = { kind: 'box'; minX: number; maxX: number; minZ: number; maxZ: number } | { kind: 'circle'; x: number; z: number; r: number }
export type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number }

// 圆形角色与静态碰撞体做推开处理，并限制在可行走范围内
export function resolveCollisions(p: { x: number; z: number }, r: number, colliders: Collider[], bounds: Bounds) {
  for (const c of colliders) {
    if (c.kind === 'circle') {
      const dx = p.x - c.x
      const dz = p.z - c.z
      const dist = Math.hypot(dx, dz)
      const min = r + c.r
      if (dist < min && dist > 1e-6) {
        p.x = c.x + (dx / dist) * min
        p.z = c.z + (dz / dist) * min
      }
    } else {
      if (p.x < c.minX - r || p.x > c.maxX + r || p.z < c.minZ - r || p.z > c.maxZ + r) continue
      const cx = Math.max(c.minX, Math.min(p.x, c.maxX))
      const cz = Math.max(c.minZ, Math.min(p.z, c.maxZ))
      const dx = p.x - cx
      const dz = p.z - cz
      const dist = Math.hypot(dx, dz)
      if (dist < r) {
        if (dist > 1e-6) {
          p.x = cx + (dx / dist) * r
          p.z = cz + (dz / dist) * r
        } else {
          // 圆心落在矩形内：沿最近的边推出去
          const push = [c.maxX - p.x + r, p.x - c.minX + r, c.maxZ - p.z + r, p.z - c.minZ + r]
          const k = push.indexOf(Math.min(...push))
          if (k === 0) p.x = c.maxX + r
          else if (k === 1) p.x = c.minX - r
          else if (k === 2) p.z = c.maxZ + r
          else p.z = c.minZ - r
        }
      }
    }
  }
  p.x = Math.max(bounds.minX, Math.min(bounds.maxX, p.x))
  p.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, p.z))
}

// 在给定点附近找一个不与物体重叠的空位
export function freeSpot(x: number, z: number, colliders: Collider[], bounds: Bounds) {
  const p = { x, z }
  for (let i = 0; i < 5; i++) resolveCollisions(p, 0.36, colliders, bounds)
  return p
}
