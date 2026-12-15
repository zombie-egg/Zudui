import * as THREE from 'three'

import { canvasTexture, FONT, shade, toon, toonGradient, type Collider } from './kit'

// 搭建场景用的小积木：所有坐标都是相对当前区域中心的局部坐标

/** 会遮挡角色的物体：角色走到它后面时整组变半透明。box 是世界坐标下的包围盒（h 为高度） */
export type Fade = { walls: THREE.Group; mats: THREE.Material[]; o: number; box: { minX: number; maxX: number; minZ: number; maxZ: number; h: number } }

/** 门：走近时出现「进入 / 离开」按钮，点一下传送到 to */
export type Door = { x: number; z: number; label: string; to: { x: number; z: number }; dir: number }

/** 不能点的建筑名牌 */
export type Label = { text: string; x: number; y: number; z: number }

export type Ctx = {
  root: THREE.Group
  parent: THREE.Object3D
  ox: number
  oz: number
  colliders: Collider[]
  geos: THREE.BufferGeometry[]
  mats: THREE.Material[]
  textures: THREE.Texture[]
  tickers: ((t: number, dt: number) => void)[]
  fades: Fade[]
  glows: Map<string, THREE.MeshBasicMaterial>
  doors: Door[]
  labels: Label[]
}

export function put(ctx: Ctx, geo: THREE.BufferGeometry, mat: string | THREE.Material, x: number, y: number, z: number, p: THREE.Object3D = ctx.parent) {
  ctx.geos.push(geo)
  const m = new THREE.Mesh(geo, typeof mat === 'string' ? toon(mat) : mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  p.add(m)
  return m
}

type M = string | THREE.Material
export const box = (ctx: Ctx, w: number, h: number, d: number, c: M, x: number, y: number, z: number, p?: THREE.Object3D) => put(ctx, new THREE.BoxGeometry(w, h, d), c, x, y, z, p)
export const cyl = (ctx: Ctx, rt: number, rb: number, h: number, c: M, x: number, y: number, z: number, seg = 16, p?: THREE.Object3D) => put(ctx, new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, p)
export const ball = (ctx: Ctx, r: number, c: M, x: number, y: number, z: number, p?: THREE.Object3D) => put(ctx, new THREE.SphereGeometry(r, 16, 12), c, x, y, z, p)

export function flat(ctx: Ctx, w: number, d: number, mat: M, x: number, y: number, z: number, p?: THREE.Object3D) {
  const m = put(ctx, new THREE.PlaneGeometry(w, d), mat, x, y, z, p)
  m.rotation.x = -Math.PI / 2
  m.castShadow = false
  m.userData.noOutline = true
  return m
}

export function rbox(ctx: Ctx, w: number, h: number, d: number, r: number, c: M, x: number, y: number, z: number, p?: THREE.Object3D) {
  const shape = new THREE.Shape()
  const hw = w / 2 - r
  const hd = d / 2 - r
  shape.moveTo(-hw, -d / 2)
  shape.lineTo(hw, -d / 2)
  shape.quadraticCurveTo(w / 2, -d / 2, w / 2, -hd)
  shape.lineTo(w / 2, hd)
  shape.quadraticCurveTo(w / 2, d / 2, hw, d / 2)
  shape.lineTo(-hw, d / 2)
  shape.quadraticCurveTo(-w / 2, d / 2, -w / 2, hd)
  shape.lineTo(-w / 2, -hd)
  shape.quadraticCurveTo(-w / 2, -d / 2, -hw, -d / 2)
  const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.01, h - r * 1.2), bevelEnabled: true, bevelSize: r * 0.6, bevelThickness: r * 0.6, bevelSegments: 2, curveSegments: 4 })
  geo.rotateX(-Math.PI / 2)
  geo.computeBoundingBox()
  const bb = geo.boundingBox!
  geo.translate(0, -(bb.min.y + bb.max.y) / 2, 0)
  return put(ctx, geo, c, x, y, z, p)
}

export function grp(ctx: Ctx, x: number, z: number, rot = 0, p: THREE.Object3D = ctx.parent) {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.rotation.y = rot
  p.add(g)
  return g
}

export function block(ctx: Ctx, x: number, z: number, w: number, d: number, rot = 0) {
  const c = Math.abs(Math.cos(rot))
  const s = Math.abs(Math.sin(rot))
  const W = c * w + s * d
  const D = s * w + c * d
  const X = x + ctx.ox
  const Z = z + ctx.oz
  ctx.colliders.push({ kind: 'box', minX: X - W / 2, maxX: X + W / 2, minZ: Z - D / 2, maxZ: Z + D / 2 })
}

export const round = (ctx: Ctx, x: number, z: number, r: number) => ctx.colliders.push({ kind: 'circle', x: x + ctx.ox, z: z + ctx.oz, r })

export function texMat(ctx: Ctx, tex: THREE.Texture, basic = false) {
  ctx.textures.push(tex)
  const m = basic ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : new THREE.MeshToonMaterial({ map: tex, gradientMap: toonGradient() })
  ctx.mats.push(m)
  return m
}

// 自发光的颜色（屏幕、霓虹灯），不受光照影响
export function glow(ctx: Ctx, color: string) {
  let m = ctx.glows.get(color)
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, toneMapped: false })
    ctx.glows.set(color, m)
    ctx.mats.push(m)
  }
  return m
}

/** 文字招牌贴图 */
export function textTex(lines: { text: string; size: number; color: string; y: number; weight?: number }[], w: number, h: number, bg: string, radius = 28, border?: string) {
  return canvasTexture(w, h, (c) => {
    c.fillStyle = bg
    c.beginPath()
    c.roundRect(0, 0, w, h, radius)
    c.fill()
    if (border) {
      c.strokeStyle = border
      c.lineWidth = 10
      c.beginPath()
      c.roundRect(10, 10, w - 20, h - 20, radius * 0.7)
      c.stroke()
    }
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (const l of lines) {
      c.font = `${l.weight ?? 800} ${l.size}px ${FONT}`
      c.fillStyle = l.color
      c.fillText(l.text, w / 2, l.y)
    }
  })
}

/** 竖立的招牌板：正面朝 +z，再按 rot 转向 */
export function board(ctx: Ctx, tex: THREE.Texture, w: number, h: number, x: number, y: number, z: number, rot = 0, frame = '#8a5a3c', p?: THREE.Object3D, basic = false) {
  const g = grp(ctx, x, z, rot, p)
  box(ctx, w + 0.14, h + 0.14, 0.1, frame, 0, y, -0.03, g)
  const face = put(ctx, new THREE.PlaneGeometry(w, h), texMat(ctx, tex, basic), 0, y, 0.025, g)
  face.castShadow = false
  face.userData.noOutline = true
  return g
}

// ——— 家具与道具 ———

export function chair(ctx: Ctx, x: number, z: number, rot: number, seat: string, p?: THREE.Object3D) {
  const g = grp(ctx, x, z, rot, p)
  for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) cyl(ctx, 0.03, 0.03, 0.45, '#9a6a45', lx, 0.225, lz, 6, g)
  rbox(ctx, 0.5, 0.08, 0.5, 0.05, seat, 0, 0.5, 0, g)
  rbox(ctx, 0.5, 0.45, 0.07, 0.03, '#b98058', 0, 0.78, -0.22, g)
  return g
}

export function roundTable(ctx: Ctx, x: number, z: number, top: string, seats: string[], cloth?: string) {
  cyl(ctx, 0.7, 0.7, 0.07, top, x, 0.78, z, 24)
  if (cloth) cyl(ctx, 0.74, 0.8, 0.26, cloth, x, 0.66, z, 24)
  cyl(ctx, 0.07, 0.09, 0.72, '#7d5435', x, 0.37, z, 10)
  cyl(ctx, 0.35, 0.38, 0.04, '#7d5435', x, 0.02, z, 16)
  round(ctx, x, z, 0.75)
  seats.forEach((s, i) => {
    const a = (i / seats.length) * Math.PI * 2 + 0.4
    const cx = x + Math.cos(a) * 1.05
    const cz = z + Math.sin(a) * 1.05
    chair(ctx, cx, cz, Math.atan2(x - cx, z - cz) + Math.PI, s)
    round(ctx, cx, cz, 0.28)
  })
}

export function sofa(ctx: Ctx, x: number, z: number, rot: number, len: number, color: string) {
  const g = grp(ctx, x, z, rot)
  const dark = shade(color, 0.85)
  rbox(ctx, len, 0.38, 0.95, 0.12, dark, 0, 0.27, 0, g)
  const n = Math.max(2, Math.round(len / 0.9))
  const w = (len - 0.3) / n
  for (let i = 0; i < n; i++) {
    rbox(ctx, w - 0.04, 0.16, 0.7, 0.08, color, -len / 2 + 0.15 + w * (i + 0.5), 0.52, 0.08, g)
    rbox(ctx, w - 0.06, 0.55, 0.2, 0.09, color, -len / 2 + 0.15 + w * (i + 0.5), 0.8, -0.36, g)
  }
  for (const s of [-1, 1]) rbox(ctx, 0.2, 0.5, 0.95, 0.09, dark, (len / 2 - 0.1) * s, 0.55, 0, g)
  rbox(ctx, 0.38, 0.32, 0.12, 0.08, '#f5d66c', -len / 2 + 0.5, 0.78, -0.2, g).rotation.z = 0.15
  block(ctx, x, z, len, 0.95, rot)
}

const BOOKS = ['#e58f6c', '#5b84c4', '#f2d56b', '#7fb69a', '#b5a1e0', '#f4efe4', '#e98ca5', '#33634e']

export function bookshelf(ctx: Ctx, x: number, z: number, w: number, rot = 0, h = 2.3) {
  const g = grp(ctx, x, z, rot)
  box(ctx, w, h, 0.55, '#a8704a', 0, h / 2, 0, g)
  box(ctx, w - 0.12, h - 0.12, 0.46, '#6f452b', 0, h / 2, 0.06, g)
  const rows = Math.floor(h / 0.56)
  for (let r = 0; r < rows; r++) {
    const y = 0.12 + r * 0.56
    box(ctx, w - 0.12, 0.05, 0.46, '#a8704a', 0, y, 0.06, g)
    let bx = -w / 2 + 0.12
    let i = r * 3
    while (bx < w / 2 - 0.22) {
      const bw = 0.08 + ((i * 37) % 5) * 0.015
      const bh = 0.32 + ((i * 53) % 4) * 0.04
      const b = box(ctx, bw, bh, 0.34, BOOKS[i % BOOKS.length], bx + bw / 2, y + 0.025 + bh / 2, 0.08, g)
      if (i % 9 === 4) b.rotation.z = 0.25
      bx += bw + 0.012
      i++
    }
  }
  block(ctx, x, z, w, 0.6, rot)
}

export function plant(ctx: Ctx, x: number, z: number, scale = 1, pot = '#e9875f') {
  const g = grp(ctx, x, z)
  g.scale.setScalar(scale)
  cyl(ctx, 0.3, 0.22, 0.5, pot, 0, 0.25, 0, 14, g)
  const greens = ['#6fb87f', '#5aa56c', '#8ccf8f']
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2
    const leaf = ball(ctx, 0.24, greens[i % 3], Math.cos(a) * 0.2, 0.85 + (i % 3) * 0.16, Math.sin(a) * 0.2, g)
    leaf.scale.set(1, 1.3, 0.75)
    leaf.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5)
  }
  ball(ctx, 0.28, '#7cc488', 0, 1.3, 0, g).scale.set(1, 1.2, 1)
  round(ctx, x, z, 0.36 * scale)
}

export function tree(ctx: Ctx, x: number, z: number, kind: 'round' | 'pine' | 'sakura' = 'round', s = 1, collide = true) {
  const g = grp(ctx, x, z)
  g.scale.setScalar(s)
  cyl(ctx, 0.16, 0.24, 1.4, '#8a5a3c', 0, 0.7, 0, 8, g)
  if (kind === 'pine') {
    for (let i = 0; i < 3; i++) cyl(ctx, 0, 1.25 - i * 0.3, 1.2, i % 2 ? '#4f9a68' : '#5fae76', 0, 1.6 + i * 0.6, 0, 8, g)
  } else {
    const cols = kind === 'sakura' ? ['#f7c1cf', '#f3a9bd', '#fbd6df'] : ['#7cc47e', '#69b56f', '#92d38c']
    const puffs: [number, number, number, number][] = [[0, 2.3, 0, 0.95], [0.6, 1.9, 0.2, 0.7], [-0.55, 1.95, -0.1, 0.72], [0.1, 1.9, -0.6, 0.68], [-0.1, 2.0, 0.6, 0.66], [0.2, 2.85, 0.1, 0.6]]
    puffs.forEach(([px, py, pz, r], i) => ball(ctx, r, cols[i % 3], px, py, pz, g))
  }
  if (collide) round(ctx, x, z, 0.4 * s)
}

export function bush(ctx: Ctx, x: number, z: number, s = 1, color = '#79c27b') {
  const g = grp(ctx, x, z)
  g.scale.setScalar(s)
  ball(ctx, 0.5, color, 0, 0.35, 0, g).scale.set(1.2, 0.8, 1)
  ball(ctx, 0.38, shade(color, 1.08), 0.45, 0.3, 0.1, g)
  ball(ctx, 0.36, shade(color, 0.92), -0.42, 0.28, -0.05, g)
}

export function flowers(ctx: Ctx, x: number, z: number, n = 9, spread = 0.9) {
  const cols = ['#f6a0b4', '#fbfaf6', '#f5d66c', '#b9a4e3', '#f4a56b']
  for (let i = 0; i < n; i++) {
    const a = i * 2.399
    const r = Math.sqrt(i / n) * spread
    const fx = x + Math.cos(a) * r
    const fz = z + Math.sin(a) * r
    cyl(ctx, 0.015, 0.015, 0.22, '#5aa56c', fx, 0.11, fz, 4)
    const b = ball(ctx, 0.075, cols[i % cols.length], fx, 0.25, fz)
    b.castShadow = false
  }
}

export function lampPost(ctx: Ctx, x: number, z: number) {
  cyl(ctx, 0.16, 0.2, 0.2, '#3f4a56', x, 0.1, z, 10)
  cyl(ctx, 0.05, 0.06, 2.6, '#3f4a56', x, 1.4, z, 8)
  cyl(ctx, 0.2, 0.12, 0.12, '#3f4a56', x, 2.76, z, 10)
  ball(ctx, 0.18, glow(ctx, '#fff2c4'), x, 2.95, z)
  cyl(ctx, 0.05, 0.22, 0.12, '#3f4a56', x, 3.16, z, 10)
  round(ctx, x, z, 0.22)
}

export function bench(ctx: Ctx, x: number, z: number, rot: number, color = '#c98a5a') {
  const g = grp(ctx, x, z, rot)
  for (const s of [-1, 1]) box(ctx, 0.08, 0.42, 0.5, '#4b4f58', 0.7 * s, 0.21, 0, g)
  for (let i = 0; i < 3; i++) box(ctx, 1.7, 0.05, 0.14, color, 0, 0.45, -0.17 + i * 0.17, g)
  for (let i = 0; i < 2; i++) box(ctx, 1.7, 0.12, 0.05, color, 0, 0.66 + i * 0.17, -0.27, g)
  block(ctx, x, z, 1.75, 0.6, rot)
}

export function desk(ctx: Ctx, x: number, z: number, rot: number, w = 1.3, d = 0.7, top = '#d8a878') {
  const g = grp(ctx, x, z, rot)
  box(ctx, w, 0.06, d, top, 0, 0.76, 0, g)
  for (const sx of [-1, 1]) box(ctx, 0.06, 0.73, d - 0.08, shade(top, 0.75), (w / 2 - 0.05) * sx, 0.365, 0, g)
  block(ctx, x, z, w, d, rot)
  return g
}

export function deskLamp(ctx: Ctx, x: number, y: number, z: number, color = '#f4a56b', p?: THREE.Object3D) {
  cyl(ctx, 0.08, 0.1, 0.03, color, x, y + 0.015, z, 10, p)
  cyl(ctx, 0.012, 0.012, 0.3, '#4c4f58', x, y + 0.17, z, 6, p)
  const shadeM = cyl(ctx, 0.05, 0.11, 0.1, color, x + 0.05, y + 0.32, z, 10, p)
  shadeM.rotation.z = 0.4
  ball(ctx, 0.035, glow(ctx, '#fff4c8'), x + 0.07, y + 0.28, z, p)
}

export function books(ctx: Ctx, x: number, y: number, z: number, n: number, p?: THREE.Object3D) {
  for (let i = 0; i < n; i++) {
    const b = box(ctx, 0.3, 0.05, 0.22, BOOKS[(i * 3 + Math.round(x * 7)) % BOOKS.length], x, y + 0.025 + i * 0.05, z, p)
    b.rotation.y = (i % 2 ? 0.2 : -0.15)
  }
}

export function papers(ctx: Ctx, x: number, y: number, z: number, h: number, p?: THREE.Object3D) {
  const n = Math.max(1, Math.round(h / 0.06))
  for (let i = 0; i < n; i++) {
    const b = box(ctx, 0.32, 0.055, 0.42, i % 4 === 3 ? '#f4ecdc' : '#fbfaf6', x, y + 0.03 + i * 0.06, z, p)
    b.rotation.y = Math.sin(i * 2.3 + x) * 0.18
  }
}

export function fence(ctx: Ctx, x0: number, z0: number, x1: number, z1: number, color = '#e7c79c') {
  const len = Math.hypot(x1 - x0, z1 - z0)
  const n = Math.max(1, Math.round(len / 1.4))
  for (let i = 0; i <= n; i++) {
    const t = i / n
    box(ctx, 0.14, 0.8, 0.14, color, x0 + (x1 - x0) * t, 0.4, z0 + (z1 - z0) * t)
  }
  const rot = Math.atan2(x1 - x0, z1 - z0)
  for (const y of [0.35, 0.62]) {
    const rail = box(ctx, 0.08, 0.1, len, shade(color, 0.92), (x0 + x1) / 2, y, (z0 + z1) / 2)
    rail.rotation.y = rot
  }
  block(ctx, (x0 + x1) / 2, (z0 + z1) / 2, 0.3, len, rot)
}

export function hedge(ctx: Ctx, x: number, z: number, w: number, d: number) {
  rbox(ctx, w, 0.7, d, 0.25, '#6db874', x, 0.35, z)
  block(ctx, x, z, w, d)
}

export function suitcase(ctx: Ctx, x: number, z: number, color: string, rot = 0) {
  const g = grp(ctx, x, z, rot)
  rbox(ctx, 0.45, 0.65, 0.26, 0.06, color, 0, 0.4, 0, g)
  box(ctx, 0.2, 0.04, 0.04, '#4c4f58', 0, 0.76, 0, g)
  for (const s of [-1, 1]) cyl(ctx, 0.03, 0.03, 0.04, '#2c2b31', 0.17 * s, 0.04, 0.08, 8, g).rotation.x = Math.PI / 2
  box(ctx, 0.46, 0.06, 0.27, shade(color, 0.8), 0, 0.42, 0, g)
  round(ctx, x, z, 0.3)
}
