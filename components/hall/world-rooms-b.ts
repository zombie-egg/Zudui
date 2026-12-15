import * as THREE from 'three'

import { shade } from './kit'
import { ball, bench, block, board, box, cyl, flat, glow, grp, put, rbox, round, textTex, texMat, type Ctx } from './world-kit'
import { checkerTex, stripeTex } from './world-textures'

// ——— 出租车（拼车点用） ———
export function taxi(ctx: Ctx, x: number, z: number, rot: number, body = '#f6c945') {
  const g = grp(ctx, x, z, rot)
  rbox(ctx, 1.7, 0.6, 3.3, 0.2, body, 0, 0.58, 0, g)
  rbox(ctx, 1.46, 0.52, 1.75, 0.18, body, 0, 1.1, -0.15, g)
  box(ctx, 1.5, 0.32, 1.6, glow(ctx, '#bfe3f5'), 0, 1.13, -0.15, g)
  box(ctx, 1.72, 0.1, 3.0, '#2c2b31', 0, 0.68, 0, g).userData.noOutline = true
  for (let i = 0; i < 8; i++) box(ctx, 1.73, 0.05, 0.18, '#fbfaf6', 0, 0.705, -1.3 + i * 0.37, g).userData.noOutline = true
  rbox(ctx, 0.62, 0.22, 0.3, 0.05, '#fbfaf6', 0, 1.47, -0.15, g)
  box(ctx, 0.5, 0.1, 0.31, '#dc5a64', 0, 1.47, -0.15, g).userData.noOutline = true
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = cyl(ctx, 0.3, 0.3, 0.24, '#2c2b31', 0.78 * sx, 0.3, 1.05 * sz, 14, g)
    w.rotation.z = Math.PI / 2
    const hub = cyl(ctx, 0.14, 0.14, 0.26, '#c3c7ce', 0.78 * sx, 0.3, 1.05 * sz, 10, g)
    hub.rotation.z = Math.PI / 2
  }
  for (const s of [-1, 1]) {
    ball(ctx, 0.11, glow(ctx, '#fff4c8'), 0.55 * s, 0.62, 1.62, g).scale.z = 0.5
    ball(ctx, 0.09, glow(ctx, '#ff6b6b'), 0.6 * s, 0.66, -1.62, g).scale.z = 0.5
  }
  block(ctx, x, z, 1.8, 3.4, rot)
}

// ——— 拼单：购物拼单商场（一排小摊位） ———
export function mall(ctx: Ctx) {
  box(ctx, 16, 0.08, 16, '#e9dcc4', 0, 0.04, 0)
  flat(ctx, 15.9, 15.9, texMat(ctx, checkerTex('#fbe9ee', '#fff8f0', 12)), 0, 0.085, 0)
  const stalls = [
    { x: -5, name: '零食拼单', c: '#dc5a64', goods: ['#f5d66c', '#f4a56b', '#dc5a64'] },
    { x: 0, name: '奶茶拼单', c: '#4ba9a2', goods: ['#f4ecdc', '#c98a5a', '#ee93ab'] },
    { x: 5, name: '日用拼单', c: '#5179bd', goods: ['#8cbce8', '#fbfaf6', '#97d1ad'] },
  ]
  for (const st of stalls) {
    const g = grp(ctx, st.x, -5.6)
    rbox(ctx, 3.4, 1, 1.2, 0.08, '#f4ecdc', 0, 0.5, 0.2, g)
    box(ctx, 3.42, 0.25, 1.22, st.c, 0, 0.88, 0.2, g)
    box(ctx, 3.6, 2.2, 0.15, shade(st.c, 0.85), 0, 1.1, -0.75, g)
    for (const s of [-1, 1]) box(ctx, 0.1, 2.5, 0.1, '#fbfaf6', 1.7 * s, 1.25, 0.85, g)
    const awn = put(ctx, new THREE.BoxGeometry(3.9, 0.1, 1.9), texMat(ctx, stripeTex(st.c, '#fbfaf6')), 0, 2.6, 0.2, g)
    awn.rotation.x = 0.22
    st.goods.forEach((col, i) => {
      for (let k = 0; k < 3; k++) {
        if (i === 1) cyl(ctx, 0.1, 0.08, 0.26, col, -0.9 + k * 0.3 + i * 0.9, 1.13, 0.1, 10, g)
        else rbox(ctx, 0.26, 0.22, 0.22, 0.04, col, -1.2 + k * 0.3 + i * 0.9, 1.12, 0.15, g)
      }
    })
    board(ctx, textTex([{ text: st.name, size: 72, color: '#fbfaf6', y: 70 }], 420, 140, st.c, 22), 1.8, 0.6, 0, 3.25, 0.0, 0, '#fbfaf6', g)
    block(ctx, st.x, -5.4, 3.7, 1.8)
  }
  // 堆成小山的快递箱
  const parcel = (x: number, y: number, z: number, s: number, r: number) => {
    const b = box(ctx, s, s * 0.75, s, '#d9a86a', x, y + s * 0.375, z)
    b.rotation.y = r
    box(ctx, s * 1.01, s * 0.76, 0.08, '#c3c7ce', x, y + s * 0.375, z).rotation.y = r
  }
  parcel(5.2, 0, 2.2, 0.9, 0.1)
  parcel(6.2, 0, 2.5, 0.7, -0.3)
  parcel(5.5, 0.67, 2.3, 0.6, 0.5)
  parcel(6.4, 0, 3.5, 0.6, 0.2)
  block(ctx, 5.8, 2.7, 2.2, 2)
  // 购物车
  for (const [x, z, r] of [[-4.2, 1.6, 0.4], [-2.6, 2.6, -0.3]] as const) {
    const g = grp(ctx, x, z, r)
    const wire = new THREE.MeshBasicMaterial({ color: '#7b808a', wireframe: true })
    ctx.mats.push(wire)
    put(ctx, new THREE.BoxGeometry(0.7, 0.45, 1, 3, 2, 4), wire, 0, 0.7, 0, g).userData.noOutline = true
    box(ctx, 0.7, 0.03, 1, '#7b808a', 0, 0.48, 0, g)
    cyl(ctx, 0.02, 0.02, 0.75, '#dc5a64', 0, 1.0, -0.6, 6, g).rotation.z = Math.PI / 2
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) ball(ctx, 0.06, '#2c2b31', 0.3 * sx, 0.06, 0.4 * sz, g)
    rbox(ctx, 0.3, 0.25, 0.3, 0.04, '#f4a56b', 0.1, 0.85, 0.15, g)
    block(ctx, x, z, 0.8, 1.2, r)
  }
  // 气球
  const balloons = new THREE.Group()
  balloons.userData.dynamic = true
  balloons.position.set(-6.4, 0, -1.6)
  ctx.parent.add(balloons)
  const bc = ['#ee93ab', '#f5d66c', '#8cbce8', '#97d1ad']
  bc.forEach((c, i) => {
    const b = ball(ctx, 0.3, c, Math.cos(i * 1.6) * 0.35, 2.4 + (i % 2) * 0.35, Math.sin(i * 1.6) * 0.35, balloons)
    b.scale.y = 1.15
    cyl(ctx, 0.005, 0.005, 2.1, '#fbfaf6', Math.cos(i * 1.6) * 0.17, 1.1, Math.sin(i * 1.6) * 0.17, 3, balloons).castShadow = false
  })
  ctx.tickers.push((t) => {
    balloons.children.forEach((c, i) => {
      if ((c as THREE.Mesh).geometry.type === 'SphereGeometry') c.position.y = 2.4 + (i % 4 > 1 ? 0.35 : 0) + Math.sin(t * 1.4 + i) * 0.06
    })
  })
  rbox(ctx, 0.5, 0.25, 0.5, 0.05, '#4c4f58', -6.4, 0.12, -1.6)
  round(ctx, -6.4, -1.6, 0.4)
  board(ctx, textTex([{ text: '满 3 人成团', size: 70, color: '#dc5a64', y: 70 }, { text: '一起拼更划算', size: 40, color: '#8a5a3c', y: 150, weight: 700 }], 420, 200, '#fff6e8', 22), 1.6, 0.75, 1.5, 1.3, 1.6, 0.25, '#dc5a64')
  cyl(ctx, 0.04, 0.04, 1, '#8a5a3c', 1.5, 0.5, 1.55, 6)
  round(ctx, 1.5, 1.55, 0.2)
  bench(ctx, -1, 6.4, Math.PI)
}
