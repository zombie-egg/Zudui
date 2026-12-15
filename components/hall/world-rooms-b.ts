import * as THREE from 'three'

import { shade } from './kit'
import {
  ball, bench, block, board, box, bush, cyl, fence, flat, flowers, glow, grp, hedge, lampPost, put, rbox, round,
  suitcase, textTex, texMat, tree, type Ctx,
} from './world-kit'
import { asphaltTex, brickTex, checkerTex, departuresTex, plazaTex, stripeTex } from './world-textures'

// ——— 拼车：学生生活 1 区，几辆计程车 ———
function taxi(ctx: Ctx, x: number, z: number, rot: number, body = '#f6c945') {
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

export function parking(ctx: Ctx) {
  box(ctx, 16, 0.06, 16, '#9aa0a8', 0, 0.03, 0)
  flat(ctx, 15.9, 15.9, texMat(ctx, asphaltTex()), 0, 0.065, 0)
  taxi(ctx, -5.3, -5.4, 0)
  taxi(ctx, -2.35, -5.4, 0)
  taxi(ctx, 0.6, -5.4, 0, '#f5d66c')
  taxi(ctx, 4.2, 1.6, Math.PI / 2)
  // 一区拼车点候车亭
  const s = grp(ctx, -4.6, 4.6)
  for (const x of [-1.5, 1.5]) box(ctx, 0.1, 2.3, 0.1, '#4c4f58', x, 1.15, -0.5, s)
  box(ctx, 3.4, 0.12, 1.4, '#4ba9a2', 0, 2.36, 0, s)
  box(ctx, 3.2, 1.4, 0.05, glow(ctx, '#d9f1fb'), 0, 1.2, -0.55, s)
  box(ctx, 2.6, 0.08, 0.45, '#c98a5a', 0, 0.48, -0.25, s)
  for (const x of [-1.1, 1.1]) box(ctx, 0.08, 0.45, 0.4, '#4c4f58', x, 0.24, -0.25, s)
  board(ctx, textTex([{ text: '一区拼车点', size: 64, color: '#fbfaf6', y: 72 }, { text: '机场 · 高铁站 · 市区', size: 36, color: '#d9f1fb', y: 150, weight: 700 }], 512, 200, '#2d5aa8', 20), 1.9, 0.75, 0, 2.85, 0.1, 0, '#4c4f58', s)
  block(ctx, -4.6, 4.4, 3.4, 0.6)
  // P 字立牌与路锥
  cyl(ctx, 0.05, 0.05, 2.4, '#4c4f58', 6.6, 1.2, -6.8, 8)
  board(ctx, textTex([{ text: 'P', size: 150, color: '#fbfaf6', y: 110 }], 200, 200, '#2d5aa8', 30), 0.8, 0.8, 6.6, 2.4, -6.75, 0, '#fbfaf6')
  round(ctx, 6.6, -6.8, 0.15)
  for (const [x, z] of [[2.3, -2.2], [3, -2.2], [6.5, 5.5], [5.8, 6.3]] as const) {
    cyl(ctx, 0.03, 0.17, 0.45, '#f4733f', x, 0.28, z, 10)
    cyl(ctx, 0.13, 0.13, 0.06, '#fbfaf6', x, 0.3, z, 10)
  }
  hedge(ctx, -7.6, 0, 0.6, 15)
  hedge(ctx, 0, -7.6, 15, 0.6)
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
  board(ctx, textTex([{ text: '二区拼单市集', size: 70, color: '#dc5a64', y: 70 }, { text: '一起拼更划算', size: 40, color: '#8a5a3c', y: 150, weight: 700 }], 420, 200, '#fff6e8', 22), 1.6, 0.75, 1.5, 1.3, 1.6, 0.25, '#dc5a64')
  cyl(ctx, 0.04, 0.04, 1, '#8a5a3c', 1.5, 0.5, 1.55, 6)
  round(ctx, 1.5, 1.55, 0.2)
  bench(ctx, -1, 6.4, Math.PI)
}

// ——— 旅行：有火车和飞机的车站 ———
export function travel(ctx: Ctx) {
  box(ctx, 16, 0.06, 16, '#d8d2c6', 0, 0.03, 0)
  flat(ctx, 15.9, 15.9, '#e8e1d3', 0, 0.065, 0)
  // 铁轨
  flat(ctx, 16, 2.4, '#b9aa95', 0, 0.075, -5.6)
  for (let i = 0; i < 20; i++) box(ctx, 0.3, 0.06, 1.7, '#9a6a45', -7.6 + i * 0.8, 0.1, -5.6)
  for (const s of [-1, 1]) box(ctx, 16, 0.08, 0.1, '#8a8f98', 0, 0.16, -5.6 + 0.6 * s)
  box(ctx, 16, 0.02, 0.18, '#f5d66c', 0, 0.08, -4.15)
  // 列车：车头 + 两节车厢（日式新干线配色）
  const train = grp(ctx, -0.4, -5.6)
  for (const x of [-4.6, -0.2]) {
    rbox(ctx, 4.2, 1.7, 1.9, 0.3, '#fbfaf6', x, 1.25, 0, train)
    box(ctx, 4.22, 0.2, 1.92, '#3f74c9', x, 0.82, 0, train)
    box(ctx, 3.6, 0.44, 1.94, glow(ctx, '#bfe3f5'), x, 1.52, 0, train)
    for (let i = 0; i < 6; i++) box(ctx, 0.08, 0.46, 1.96, '#fbfaf6', x - 1.5 + i * 0.6, 1.52, 0, train).userData.noOutline = true
    box(ctx, 3.9, 0.14, 1.6, '#dfe6ee', x, 2.15, 0, train)
    for (const s of [-1, 1]) cyl(ctx, 0.25, 0.25, 1.9, '#4c4f58', x + 1.4 * s, 0.32, 0, 12, train).rotation.x = Math.PI / 2
  }
  rbox(ctx, 2.4, 1.7, 1.9, 0.3, '#fbfaf6', 3.2, 1.25, 0, train)
  const nose = ball(ctx, 0.95, '#fbfaf6', 4.4, 1.12, 0, train)
  nose.scale.set(1.7, 0.85, 1)
  const wind = ball(ctx, 0.8, glow(ctx, '#2c3e5c'), 4.3, 1.45, 0, train)
  wind.scale.set(1.3, 0.4, 0.82)
  box(ctx, 2.5, 0.2, 1.92, '#3f74c9', 3.2, 0.82, 0, train)
  ball(ctx, 0.12, glow(ctx, '#fff4c8'), 5.85, 0.95, 0.45, train)
  ball(ctx, 0.12, glow(ctx, '#fff4c8'), 5.85, 0.95, -0.45, train)
  cyl(ctx, 0.25, 0.25, 1.9, '#4c4f58', 3, 0.32, 0, 12, train).rotation.x = Math.PI / 2
  block(ctx, -0.4, -5.6, 16, 2.4)
  // 停机坪上的小飞机
  const plane = grp(ctx, 3.2, 2.6, 0.35)
  flat(ctx, 7.6, 7, '#c7cdd4', 0, 0.08, 0, plane)
  for (let i = 0; i < 4; i++) flat(ctx, 0.8, 0.18, '#fbfaf6', -3 + i * 2, 0.09, 3.1, plane)
  const body = put(ctx, new THREE.CapsuleGeometry(0.62, 4.6, 6, 16), '#fbfaf6', 0, 1.25, 0, plane)
  body.rotation.z = Math.PI / 2
  box(ctx, 3.6, 0.16, 1.27, glow(ctx, '#2c3e5c'), 0.2, 1.48, 0, plane).userData.noOutline = true
  box(ctx, 4.8, 0.1, 1.26, '#3f74c9', 0, 1.06, 0, plane).userData.noOutline = true
  rbox(ctx, 1.3, 0.12, 6.4, 0.05, '#e4e9ef', 0.3, 1.0, 0, plane)
  for (const s of [-1, 1]) {
    const eng = cyl(ctx, 0.25, 0.22, 0.9, '#c3c7ce', 0.6, 0.78, 1.7 * s, 12, plane)
    eng.rotation.z = Math.PI / 2
    cyl(ctx, 0.04, 0.04, 0.6, '#4c4f58', 0.4, 0.35, 0.55 * s, 6, plane)
    ball(ctx, 0.12, '#2c2b31', 0.4, 0.12, 0.55 * s, plane)
  }
  box(ctx, 1.1, 1.3, 0.12, '#3f74c9', -2.6, 2.1, 0, plane).rotation.z = 0.35
  rbox(ctx, 0.8, 0.08, 2.4, 0.03, '#e4e9ef', -2.7, 1.4, 0, plane)
  ball(ctx, 0.1, '#2c2b31', 2.2, 0.12, 0, plane)
  cyl(ctx, 0.04, 0.04, 0.6, '#4c4f58', 2.2, 0.4, 0, 6, plane)
  block(ctx, 3.2, 2.6, 6.2, 1.5, 0.35)
  block(ctx, 3.4, 2.6, 1.4, 6.4, 0.35)
  // 出发信息屏、行李与长椅
  const bd = grp(ctx, -5.2, -2.8)
  for (const s of [-1, 1]) box(ctx, 0.1, 2.2, 0.1, '#4c4f58', 1.05 * s, 1.1, 0, bd)
  board(ctx, departuresTex(), 2.2, 1.2, 0, 2.2, 0.06, 0, '#4c4f58', bd)
  block(ctx, -5.2, -2.8, 2.3, 0.3)
  suitcase(ctx, -4.4, 0.6, '#ee93ab', 0.3)
  suitcase(ctx, -3.8, 0.9, '#5179bd', -0.2)
  suitcase(ctx, -5.6, 2.4, '#f5d66c', 0.6)
  bench(ctx, -6.4, -0.2, Math.PI / 2, '#5179bd')
  // 风向袋
  cyl(ctx, 0.04, 0.05, 3, '#fbfaf6', 7.2, 1.5, 7)
  const sock = cyl(ctx, 0.18, 0.08, 0.9, '#f4733f', 7.6, 2.8, 7, 10)
  sock.rotation.z = Math.PI / 2
  round(ctx, 7.2, 7, 0.15)
  board(ctx, textTex([{ text: '生活区出发站', size: 80, color: '#fbfaf6', y: 75 }, { text: '一起出发去远方', size: 40, color: '#d9f1fb', y: 160, weight: 700 }], 512, 210, '#3f74c9', 24), 2.4, 1, -6.4, 1.6, -3.8, 0.6, '#fbfaf6')
  cyl(ctx, 0.05, 0.05, 1.2, '#4c4f58', -6.4, 0.6, -3.85, 6)
  round(ctx, -6.4, -3.85, 0.25)
}

// ——— 其他：一大片自由空地 ———
export function openField(ctx: Ctx) {
  fence(ctx, -7.8, -7.8, 7.8, -7.8)
  fence(ctx, -7.8, -7.8, -7.8, 7.8)
  tree(ctx, -6.2, -6.2, 'sakura', 1.1)
  tree(ctx, 6.3, -6.4, 'round', 1)
  // 野餐垫
  const mat = texMat(ctx, checkerTex('#dc5a64', '#fbfaf6', 6))
  flat(ctx, 2.2, 2.2, mat, -4.5, 0.03, 4.2).rotation.z = 0.2
  rbox(ctx, 0.6, 0.35, 0.4, 0.06, '#c98a5a', -4.1, 0.2, 3.8)
  ball(ctx, 0.1, '#dc5a64', -4.9, 0.1, 4.5)
  flowers(ctx, 5.6, 5.4, 12, 1.1)
  flowers(ctx, -1.6, -6.2, 10, 1)
  const post = grp(ctx, 0, -6.4)
  box(ctx, 0.14, 1.9, 0.14, '#8a5a3c', 0, 0.95, 0, post)
  board(ctx, textTex([{ text: '自由空地', size: 76, color: '#33634e', y: 70 }, { text: '想约什么都可以', size: 40, color: '#5b3a22', y: 152, weight: 700 }], 480, 200, '#fff6e8', 22), 1.8, 0.75, 0, 1.6, 0.1, 0, '#8a5a3c', post)
  round(ctx, 0, -6.4, 0.2)
}

// ——— 中央广场：出生点，喷泉、长椅、路灯 ———
export function plaza(ctx: Ctx) {
  box(ctx, 36, 0.06, 16, '#ddcfb3', 0, 0.03, 0)
  flat(ctx, 35.9, 15.9, texMat(ctx, plazaTex(9, 4)), 0, 0.065, 0)
  // 喷泉
  const fz = -2.6
  cyl(ctx, 2.4, 2.5, 0.55, '#f2e9d8', 0, 0.28, fz, 32)
  cyl(ctx, 2.15, 2.15, 0.04, glow(ctx, '#9fd6f0'), 0, 0.5, fz, 32)
  cyl(ctx, 0.35, 0.45, 1.3, '#f2e9d8', 0, 0.9, fz, 16)
  cyl(ctx, 0.95, 0.6, 0.25, '#f2e9d8', 0, 1.6, fz, 20)
  cyl(ctx, 0.85, 0.85, 0.03, glow(ctx, '#9fd6f0'), 0, 1.72, fz, 20)
  round(ctx, 0, fz, 2.5)
  const water = new THREE.Group()
  water.userData.dynamic = true
  ctx.parent.add(water)
  const drop = new THREE.MeshBasicMaterial({ color: '#c9ecfa', transparent: true, opacity: 0.85 })
  ctx.mats.push(drop)
  const drops: THREE.Mesh[] = []
  for (let i = 0; i < 10; i++) {
    const d = put(ctx, new THREE.SphereGeometry(0.09, 8, 6), drop, 0, 1.9, fz, water)
    d.castShadow = false
    drops.push(d)
  }
  ctx.tickers.push((t) => {
    drops.forEach((d, i) => {
      const k = ((t * 0.7 + i / drops.length) % 1)
      const a = (i / drops.length) * Math.PI * 2
      d.position.set(Math.cos(a) * k * 1.1, 1.9 + Math.sin(k * Math.PI) * 0.9 - k * 0.3, fz + Math.sin(a) * k * 1.1)
    })
  })
  // 拱门招牌
  for (const s of [-1, 1]) {
    rbox(ctx, 0.6, 3.6, 0.6, 0.08, '#c8694f', 4 * s, 1.8, -7.2)
    box(ctx, 0.7, 0.2, 0.7, '#fbfaf6', 4 * s, 3.65, -7.2)
    round(ctx, 4 * s, -7.2, 0.4)
  }
  board(ctx, textTex([{ text: '黎安广场 · 组队大厅', size: 96, color: '#fff6e8', y: 104 }, { text: "LI'AN INTER-SCHOOL TEAM-UP HALL", size: 38, color: '#ffe0b8', y: 190, weight: 700 }], 1024, 240, '#2f5f4a', 36, '#f5d66c'), 7.6, 1.8, 0, 4.4, -7.1, 0, '#c8694f')
  for (const [x, z, r] of [[-5.5, 2.5, Math.PI * 0.8], [5.5, 2.5, -Math.PI * 0.8], [-5.8, -4.6, Math.PI * 0.25], [5.8, -4.6, -Math.PI * 0.25]] as const) bench(ctx, x, z, r)
  for (const x of [-15, -9, 9, 15]) for (const z of [-6.2, 6.2]) lampPost(ctx, x, z)
  for (const [x, z] of [[-12, -4.5], [12, -4.5], [-12, 4.5], [12, 4.5]] as const) {
    cyl(ctx, 1.2, 1.25, 0.4, '#d9c3a0', x, 0.2, z, 20)
    flat(ctx, 2.2, 2.2, '#8ccf6f', x, 0.41, z)
    flowers(ctx, x, z, 14, 0.9)
    round(ctx, x, z, 1.25)
  }
  tree(ctx, -16.5, -6.4, 'sakura', 1.15)
  tree(ctx, 16.5, -6.4, 'sakura', 1.15)
  tree(ctx, -16.5, 6.4, 'round', 1)
  tree(ctx, 16.5, 6.4, 'round', 1)
  // 指路牌
  const sp = grp(ctx, 3.4, 4.8)
  box(ctx, 0.12, 2.3, 0.12, '#8a5a3c', 0, 1.15, 0, sp)
  const arrows: [string, string, number][] = [['约饭 · 运动', '#f4a56b', 0.4], ['自习 · 考研', '#97d1ad', -0.5], ['拼车 · 旅行', '#8cbce8', 2.6]]
  arrows.forEach(([t, c, r], i) => {
    const a = grp(ctx, 0, 0, r, sp)
    board(ctx, textTex([{ text: t, size: 44, color: '#3d2412', y: 52 }], 300, 100, c, 14), 1.2, 0.36, 0.55, 2 - i * 0.45, 0.08, 0, '#8a5a3c', a)
  })
  round(ctx, 3.4, 4.8, 0.2)
}

// ——— 地图外围：红砖教学楼、树与灌木 ———
function brickBuilding(ctx: Ctx, x: number, z: number, w: number, h: number, d: number, rot = 0, roof = '#7a4f45') {
  const g = grp(ctx, x, z, rot)
  put(ctx, new THREE.BoxGeometry(w, h, d), texMat(ctx, brickTex(w / 2, h / 2)), 0, h / 2, 0, g)
  for (let y = 1.6; y < h - 0.6; y += 1.7) box(ctx, w + 0.06, 0.14, d + 0.06, '#f4ecdc', 0, y - 0.65, 0, g)
  const glass = glow(ctx, '#bfe3f5')
  for (let y = 1.6; y < h - 0.6; y += 1.7) {
    for (let i = 0; i < Math.floor(w / 1.6); i++) {
      const wx = -w / 2 + 0.9 + i * 1.6
      box(ctx, 0.9, 1.0, 0.08, '#fbfaf6', wx, y, d / 2 + 0.02, g)
      box(ctx, 0.74, 0.84, 0.06, glass, wx, y, d / 2 + 0.05, g)
    }
  }
  box(ctx, w + 0.5, 0.3, d + 0.5, '#f4ecdc', 0, h + 0.15, 0, g)
  const r = put(ctx, new THREE.CylinderGeometry(0, Math.max(w, d) * 0.62, 1.6, 4), roof, 0, h + 1.1, 0, g)
  r.rotation.y = Math.PI / 4
  r.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d))
}

function clockTower(ctx: Ctx, x: number, z: number) {
  put(ctx, new THREE.BoxGeometry(3, 11, 3), texMat(ctx, brickTex(1.5, 5.5)), x, 5.5, z)
  box(ctx, 3.3, 0.3, 3.3, '#f4ecdc', x, 11.1, z)
  cyl(ctx, 0.95, 0.95, 0.1, '#fbfaf6', x, 9.3, z + 1.55, 24).rotation.x = Math.PI / 2
  box(ctx, 0.06, 0.7, 0.05, '#2c2b31', x, 9.5, z + 1.62)
  box(ctx, 0.5, 0.06, 0.05, '#2c2b31', x + 0.2, 9.3, z + 1.62)
  const r = cyl(ctx, 0, 2.5, 2.6, '#2f5f4a', x, 12.55, z, 4)
  r.rotation.y = Math.PI / 4
}

export function surroundings(ctx: Ctx) {
  // 北面是黎安湾，西侧用弧形书塔和椰林取代原来的红砖围墙。
  flat(ctx, 196, 38, glow(ctx, '#51c6df'), 0, .04, -53)
  flat(ctx, 196, 4, '#ffe8b8', 0, .03, -32)
  for (let i = 0; i < 100; i++) flat(ctx, 1 + i % 4, .13, glow(ctx, '#c1faff'), (i * 43) % 151 - 75, .055, -34.6 - i % 16)
  for (let i = 0; i < 7; i++) {
    const x = i * 18 - 54
    const z = -39 - i % 3 * 3
    box(ctx, 3.3, .38, 1, '#ffffff', x, .18, z)
    cyl(ctx, .045, .045, 3, '#d3a671', x, 1.65, z)
    cyl(ctx, 0, 1.15, 2.7, glow(ctx, '#ffffee'), x + .3, 1.84, z, 3).scale.z = .12
  }
  for (let i = 0; i < 24; i++) {
    const x = -58 + 5 * i
    cyl(ctx, .11, .22, 3.8, '#b78f66', x, 1.9, -31.6, 7)
    for (let j = 0; j < 7; j++) {
      const a = j * 2 * Math.PI / 7
      const leaf = put(ctx, new THREE.SphereGeometry(1, 6, 4), j % 2 ? '#43a766' : '#8ecb4c', x + Math.cos(a), 3.68, -31.6 + Math.sin(a))
      leaf.scale.set(1.28, .14, .39)
      leaf.rotation.order = 'YXZ'
      leaf.rotation.y = -a
      leaf.rotation.z = -.33
    }
  }
  for (let i = 0; i < 9; i++) {
    for (const side of [0, 1]) {
      const ring = cyl(ctx, 3.4 - side * .1, 3.4 - side * .1, side ? 1 : .26, side ? '#42779d' : '#fff5dc', -65, .2 + i * 1.2 + side * .57, -20, 18)
      ring.scale.z = .71
      ring.rotation.y = i * .1
    }
  }
  clockTower(ctx, -66, -4)
  brickBuilding(ctx, -67, 15, 12, 7, 6, Math.PI / 2)
  for (let i = 0; i < 13; i++) tree(ctx, -61.8 - (i % 2) * 1.4, -27 + i * 4.6, i % 3 === 2 ? 'sakura' : i % 2 ? 'round' : 'pine', 1 + (i % 3) * 0.12, false)
  // 靠镜头的两侧只放矮灌木，不挡住人物
  for (let i = 0; i < 38; i++) bush(ctx, -60 + i * 3.2, 31.2 + (i % 2) * 0.4, 0.9 + (i % 3) * 0.15, i % 4 === 0 ? '#f3a9bd' : '#79c27b')
  for (let i = 0; i < 19; i++) bush(ctx, 61.2 + (i % 2) * 0.4, -29 + i * 3.2, 0.9 + (i % 3) * 0.15, i % 5 === 0 ? '#f5d66c' : '#79c27b')
  // 道路两旁的小花丛
  for (const x of [-20, 0, 20]) for (const z of [-10, 10]) flowers(ctx, x + 2.4, z + 2.4, 8, 0.5)
}
