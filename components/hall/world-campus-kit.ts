import * as THREE from 'three'

import { shade, toon } from './kit'
import { block, board, box, cyl, flat, glow, grp, put, round, textTex, texMat, type Ctx } from './world-kit'
import { facadeTex, type FacadeKind } from './world-textures'

// 校园地图的积木：带立面贴图的楼块、屋顶、门、招牌、行道树。坐标均为世界坐标（室外 ctx.ox = ctx.oz = 0）

const facades = new WeakMap<Ctx, Map<string, THREE.Material>>()

/** 立面材质：同一种立面在一次构建里共用一份贴图 */
export function fmat(ctx: Ctx, kind: FacadeKind) {
  let m = facades.get(ctx)
  if (!m) facades.set(ctx, (m = new Map()))
  let mat = m.get(kind)
  if (!mat) m.set(kind, (mat = texMat(ctx, facadeTex(kind))))
  return mat
}

/**
 * 把几何体的 UV 换成「世界单位」：侧面 u 沿水平方向、v 为离地高度，顶面按 xz 平铺。
 * 这样一格贴图正好是 1 米宽、一层楼高，大小不同的楼共用同一张立面贴图也不会被拉伸。
 */
export function worldUV(geo: THREE.BufferGeometry, ox: number, oy: number, oz: number) {
  const pos = geo.attributes.position
  const nor = geo.attributes.normal
  const uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + ox
    const y = pos.getY(i) + oy
    const z = pos.getZ(i) + oz
    const nx = nor.getX(i)
    const ny = nor.getY(i)
    const nz = nor.getZ(i)
    if (Math.abs(ny) > 0.7) uv.setXY(i, x, z)
    else if (Math.abs(nx) > Math.abs(nz)) uv.setXY(i, nx > 0 ? -z : z, y)
    else uv.setXY(i, nz > 0 ? x : -x, y)
  }
  uv.needsUpdate = true
  return geo
}

/** 带立面贴图的楼块：(x, z) 为底面中心，y0 为底面离地高度 */
export function mass(ctx: Ctx, p: THREE.Object3D, x: number, z: number, w: number, d: number, h: number, kind: FacadeKind, y0 = 0) {
  const geo = worldUV(new THREE.BoxGeometry(w, h, d), x, y0 + h / 2, z)
  return put(ctx, geo, fmat(ctx, kind), x, y0 + h / 2, z, p)
}

/** 圆柱形楼体（会堂、电子科大的圆楼） */
export function drum(ctx: Ctx, p: THREE.Object3D, x: number, z: number, r: number, h: number, kind: FacadeKind, y0 = 0, seg = 20) {
  const geo = new THREE.CylinderGeometry(r, r, h, seg, 1, true)
  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) uv.setXY(i, Math.atan2(pos.getZ(i), pos.getX(i)) * r, pos.getY(i) + y0 + h / 2)
  const m = put(ctx, geo, fmat(ctx, kind), x, y0 + h / 2, z, p)
  cyl(ctx, r + 0.25, r + 0.25, 0.3, '#f4f1ea', x, y0 + h + 0.15, z, seg, p)
  cyl(ctx, r - 0.05, r - 0.05, 0.05, '#cfd6cf', x, y0 + h + 0.31, z, seg, p)
  return m
}

/** 平屋顶：檐口 + 女儿墙 + 屋顶设备 */
export function roof(ctx: Ctx, p: THREE.Object3D, x: number, z: number, w: number, d: number, y: number, color = '#f4f1ea', units = true) {
  box(ctx, w + 0.3, 0.3, d + 0.3, color, x, y + 0.15, z, p)
  box(ctx, w - 0.3, 0.05, d - 0.3, shade(color, 0.86), x, y + 0.31, z, p).userData.noOutline = true
  if (units && w > 5 && d > 4) {
    box(ctx, 1.2, 0.6, 0.9, '#c7cbd1', x - w * 0.22, y + 0.6, z - d * 0.15, p)
    box(ctx, 0.8, 0.45, 0.8, '#b9bec5', x + w * 0.2, y + 0.52, z + d * 0.1, p)
  }
}

/** 四坡屋顶 */
export function hipRoof(ctx: Ctx, p: THREE.Object3D, x: number, z: number, w: number, d: number, y: number, h: number, color: string) {
  const r = put(ctx, new THREE.CylinderGeometry(0, Math.SQRT1_2, h, 4, 1), color, x, y + h / 2, z, p)
  r.rotation.y = Math.PI / 4
  r.scale.set(w + 0.6, 1, d + 0.6)
  return r
}

/** 坡屋顶（人字形，屋脊沿 x） */
export function gableRoof(ctx: Ctx, p: THREE.Object3D, x: number, z: number, w: number, d: number, y: number, h: number, color: string) {
  const s = new THREE.Shape()
  s.moveTo(-d / 2 - 0.3, 0)
  s.lineTo(d / 2 + 0.3, 0)
  s.lineTo(0, h)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, { depth: w + 0.4, bevelEnabled: false })
  geo.translate(0, 0, -(w + 0.4) / 2)
  geo.rotateY(Math.PI / 2)
  return put(ctx, geo, color, x, y, z, p)
}

/** 玻璃门 + 门头雨棚，门朝 +z；返回门外踏垫的位置 */
export function entrance(ctx: Ctx, p: THREE.Object3D, x: number, z: number, color = '#f4f1ea', wide = 2) {
  box(ctx, wide + 0.5, 2.1, 0.2, color, x, 1.05, z + 0.02, p)
  box(ctx, wide, 1.8, 0.1, glow(ctx, '#bfe3f5'), x, 0.92, z + 0.1, p)
  box(ctx, 0.06, 1.8, 0.12, '#5c6b7a', x, 0.92, z + 0.12, p)
  box(ctx, wide + 1.1, 0.14, 1.2, shade(color, 0.92), x, 2.2, z + 0.6, p)
  flat(ctx, wide + 0.6, 1.2, '#c98a5a', x, 0.04, z + 0.75, p)
  return { x, z: z + 0.9 }
}

/** 竖立的楼名招牌：贴在 +z 立面上 */
export function facadeSign(ctx: Ctx, p: THREE.Object3D, text: string, x: number, y: number, z: number, w: number, bg = '#2d5aa8', fg = '#fbfaf6') {
  const t = textTex([{ text, size: 76, color: fg, y: 64 }], Math.max(256, text.length * 84 + 60), 128, bg, 16)
  board(ctx, t, w, w / Math.max(2, (text.length * 84 + 60) / 128), x, y, z + 0.06, 0, shade(bg, 0.8), p)
}

/** 门口的石头名牌 */
export function nameStone(ctx: Ctx, text: string, x: number, z: number, rot = 0, bg = '#fbf5e6', fg = '#3d2a22') {
  const g = grp(ctx, x, z, rot)
  box(ctx, 2.4, 0.7, 0.5, '#c9c1b1', 0, 0.35, 0, g)
  const t = textTex([{ text, size: 62, color: fg, y: 64 }], Math.max(256, text.length * 70 + 40), 128, bg, 8)
  const face = put(ctx, new THREE.PlaneGeometry(2.2, 0.5), texMat(ctx, t), 0, 0.38, 0.26, g)
  face.castShadow = false
  face.userData.noOutline = true
  block(ctx, x, z, 2.4, 0.5, rot)
}

/**
 * 一栋建筑的外壳：子物体都挂在返回的分组里；
 * 角色走到楼后面时整栋楼变半透明（box 为占地范围与高度），同时登记占地碰撞与名牌
 */
export function building(ctx: Ctx, minX: number, maxX: number, minZ: number, maxZ: number, h: number, name?: string, labelY?: number) {
  const g = new THREE.Group()
  g.userData.dynamic = true
  ctx.parent.add(g)
  ctx.fades.push({ walls: g, mats: [], o: 1, box: { minX, maxX, minZ, maxZ, h } })
  block(ctx, (minX + maxX) / 2, (minZ + maxZ) / 2, maxX - minX, maxZ - minZ)
  if (name) ctx.labels.push({ text: name, x: (minX + maxX) / 2, y: labelY ?? h + 1.2, z: (minZ + maxZ) / 2 })
  return g
}

/** 门：外面的踏垫 out 通往室内 inside，室内门口通回 out 外侧一步 */
export function link(ctx: Ctx, out: { x: number; z: number }, inside: { x: number; z: number }, name: string) {
  ctx.doors.push({ x: out.x, z: out.z, label: `进入${name}`, to: { x: inside.x, z: inside.z - 1.4 }, dir: Math.PI })
  ctx.doors.push({ x: inside.x, z: inside.z, label: '出门 · 回到校园', to: { x: out.x, z: out.z + 1.2 }, dir: 0 })
}

// ——— 植物 ———

const leafMats = ['#5fae5c', '#4f9d51', '#73bd63']

/** 低多边形的圆树 */
export function ltree(ctx: Ctx, x: number, z: number, s = 1, colors = leafMats, collide = true) {
  const g = grp(ctx, x, z)
  g.scale.setScalar(s)
  cyl(ctx, 0.12, 0.18, 1.2, '#8a5a3c', 0, 0.6, 0, 5, g)
  put(ctx, new THREE.IcosahedronGeometry(0.85, 0), colors[0], 0, 1.75, 0, g)
  put(ctx, new THREE.IcosahedronGeometry(0.6, 0), colors[1], 0.35, 2.25, 0.15, g)
  put(ctx, new THREE.IcosahedronGeometry(0.5, 0), colors[2], -0.3, 2.1, -0.2, g)
  if (collide) round(ctx, x, z, 0.32 * s)
}

/** 椰子树：海南校园的标配 */
export function palm(ctx: Ctx, x: number, z: number, s = 1, collide = true) {
  const g = grp(ctx, x, z, (x * 7 + z * 3) % 6)
  g.scale.setScalar(s)
  const trunk = cyl(ctx, 0.1, 0.17, 3, '#a7825a', 0.15, 1.5, 0, 5, g)
  trunk.rotation.z = -0.1
  for (let i = 0; i < 3; i++) cyl(ctx, 0.17, 0.17, 0.06, '#8d6a46', 0.15 - i * 0.05 + 0.06, 0.6 + i * 0.8, 0, 5, g)
  const leaf = toon('#5aa65a')
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const l = put(ctx, new THREE.BoxGeometry(1.5, 0.06, 0.38), i % 2 ? leaf : '#6fbb63', Math.cos(a) * 0.65, 2.95, Math.sin(a) * 0.65, g)
    l.rotation.y = -a
    l.rotation.z = -0.45
  }
  put(ctx, new THREE.IcosahedronGeometry(0.2, 0), '#7a5a32', 0, 3.0, 0, g)
  if (collide) round(ctx, x, z, 0.25 * s)
}

export function shrub(ctx: Ctx, x: number, z: number, s = 1, color = '#6db866') {
  const m = put(ctx, new THREE.IcosahedronGeometry(0.55 * s, 0), color, x, 0.35 * s, z)
  m.scale.y = 0.7
}

// ——— 车辆 ———

export function bus(ctx: Ctx, x: number, z: number, rot: number, body = '#4ba9a2') {
  const g = grp(ctx, x, z, rot)
  box(ctx, 2.1, 1.9, 6, body, 0, 1.25, 0, g)
  box(ctx, 2.14, 0.7, 5.4, glow(ctx, '#bfe3f5'), 0, 1.6, -0.1, g)
  for (let i = 0; i < 6; i++) box(ctx, 2.16, 0.72, 0.08, body, 0, 1.6, -2.6 + i * 0.95, g)
  box(ctx, 2.16, 0.22, 6.02, '#fbfaf6', 0, 0.62, 0, g)
  box(ctx, 1.9, 0.12, 5.6, shade(body, 0.85), 0, 2.26, 0, g)
  box(ctx, 1.7, 0.9, 0.05, glow(ctx, '#bfe3f5'), 0, 1.5, 3.01, g)
  box(ctx, 1.2, 0.22, 0.06, glow(ctx, '#ffd36b'), 0, 2.05, 3.02, g)
  for (const sx of [-1, 1]) for (const sz of [-1.9, 1.9]) {
    const w = cyl(ctx, 0.38, 0.38, 0.3, '#2c2b31', 0.95 * sx, 0.38, sz, 10, g)
    w.rotation.z = Math.PI / 2
  }
  block(ctx, x, z, 2.2, 6.1, rot)
}

export function fireTruck(ctx: Ctx, x: number, z: number, rot: number) {
  const g = grp(ctx, x, z, rot)
  box(ctx, 1.9, 1.4, 4.6, '#d8453b', 0, 1.0, 0, g)
  box(ctx, 1.9, 0.8, 1.4, '#d8453b', 0, 1.9, 1.5, g)
  box(ctx, 1.92, 0.5, 1.0, glow(ctx, '#bfe3f5'), 0, 2.0, 1.75, g)
  box(ctx, 1.92, 0.16, 4.62, '#fbfaf6', 0, 0.75, 0, g)
  box(ctx, 0.5, 0.2, 3.6, '#c3c7ce', 0, 1.85, -0.8, g)
  for (let i = 0; i < 5; i++) box(ctx, 0.6, 0.06, 0.06, '#c3c7ce', 0, 1.97, -2.3 + i * 0.75, g)
  box(ctx, 0.5, 0.14, 0.24, glow(ctx, '#5aa7ff'), 0, 2.36, 1.5, g)
  for (const sx of [-1, 1]) for (const sz of [-1.5, 1.4]) {
    const w = cyl(ctx, 0.36, 0.36, 0.3, '#2c2b31', 0.9 * sx, 0.36, sz, 10, g)
    w.rotation.z = Math.PI / 2
  }
  block(ctx, x, z, 2, 4.7, rot)
}

// ——— 弧形体（看台、帆形顶棚） ———

/** 圆环扇形的实体：a0→a1 为世界坐标下从 +x 往 +z 转的角度 */
export function arcSlab(ctx: Ctx, p: THREE.Object3D, mat: string | THREE.Material, cx: number, cz: number, r0: number, r1: number, a0: number, a1: number, y0: number, h: number) {
  const s = new THREE.Shape()
  // 拉伸后 shape 的 y 会变成世界的 -z，所以角度取反
  s.absarc(0, 0, r1, -a0, -a1, true)
  s.absarc(0, 0, r0, -a1, -a0, false)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 18 })
  geo.rotateX(-Math.PI / 2)
  return put(ctx, geo, typeof mat === 'string' ? mat : mat, cx, y0, cz, p)
}

/** 椭圆环（体育场外墙） */
export function ellipseRing(ctx: Ctx, p: THREE.Object3D, mat: string | THREE.Material, cx: number, cz: number, rx: number, rz: number, t: number, y0: number, h: number) {
  const s = new THREE.Shape()
  s.absellipse(0, 0, rx, rz, 0, Math.PI * 2, false, 0)
  const hole = new THREE.Path()
  hole.absellipse(0, 0, rx - t, rz - t, 0, Math.PI * 2, true, 0)
  s.holes.push(hole)
  const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 28 })
  geo.rotateX(-Math.PI / 2)
  return put(ctx, geo, mat, cx, y0, cz, p)
}

/** 圆角矩形的柱体（图书馆裙楼的圆润体块），侧面自动按世界单位贴图 */
export function pod(ctx: Ctx, p: THREE.Object3D, mat: string | THREE.Material, x: number, z: number, w: number, d: number, r: number, y0: number, h: number, rot = 0) {
  const s = new THREE.Shape()
  const hw = w / 2
  const hd = d / 2
  s.moveTo(-hw + r, -hd)
  s.lineTo(hw - r, -hd)
  s.absarc(hw - r, -hd + r, r, -Math.PI / 2, 0, false)
  s.lineTo(hw, hd - r)
  s.absarc(hw - r, hd - r, r, 0, Math.PI / 2, false)
  s.lineTo(-hw + r, hd)
  s.absarc(-hw + r, hd - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(-hw, -hd + r)
  s.absarc(-hw + r, -hd + r, r, Math.PI, Math.PI * 1.5, false)
  const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 })
  geo.rotateX(-Math.PI / 2)
  geo.rotateY(rot)
  return put(ctx, geo, mat, x, y0, z, p)
}
