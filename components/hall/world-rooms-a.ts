import * as THREE from 'three'

import { shade } from './kit'
import {
  ball, block, board, bookshelf, books, box, chair, cyl, desk, deskLamp, flat, glow, grp, papers, plant, put, rbox,
  round, roundTable, sofa, textTex, texMat, type Ctx,
} from './world-kit'
import { carpetTex, checkerTex, courtTex, darkGridTex, screenTex, monitorTex, whiteboardTex, woodTex, worldMapTex, brickTex } from './world-textures'

// 室内房间：地台 + 后、左两面高墙，前、右两面是矮墙（镜头从右前上方看，能看清整个房间），前墙正中留出门口
export const WALL_H = 2.8
const LOW = 0.55

export type Sign = { title: string; sub: string; bg: string; fg: string }
type Shell = {
  floor: THREE.Material
  wall?: string | THREE.Material
  trim?: string
  windows?: 'back' | 'left' | 'both'
  sign?: Sign
  /** 房间尺寸，默认 16×16 */
  w?: number
  d?: number
  /** 后墙高度 */
  h?: number
}

export function roomShell(ctx: Ctx, o: Shell) {
  const W = o.w ?? 16
  const D = o.d ?? 16
  const H = o.h ?? WALL_H
  box(ctx, W + 0.6, 0.3, D + 0.6, '#5b4a44', 0, -0.11, 0)
  box(ctx, W, 0.08, D, '#e9dcc4', 0, 0.04, 0)
  flat(ctx, W - 0.1, D - 0.1, o.floor, 0, 0.085, 0)
  const wall = o.wall ?? '#f2e9d8'
  const trim = o.trim ?? '#fbfaf6'
  const bz = -D / 2 + 0.15
  const lx = -W / 2 + 0.15
  box(ctx, W, H, 0.3, wall, 0, H / 2, bz)
  box(ctx, 0.3, H, D, wall, lx, H / 2, 0)
  box(ctx, W + 0.1, 0.14, 0.44, trim, 0, H + 0.07, bz)
  box(ctx, 0.44, 0.14, D + 0.1, trim, lx, H + 0.07, 0)
  box(ctx, W - 0.3, 0.24, 0.06, shade(trim, 0.85), 0.15, 0.12, bz + 0.17)
  box(ctx, 0.06, 0.24, D - 0.3, shade(trim, 0.85), lx + 0.17, 0.12, 0.15)
  // 前墙、右墙只砌到膝盖高，前墙中间是门口
  const fz = D / 2 - 0.15
  const rx = W / 2 - 0.15
  box(ctx, 0.3, LOW, D, wall, rx, LOW / 2, 0)
  box(ctx, 0.4, 0.08, D + 0.1, trim, rx, LOW + 0.04, 0)
  const gap = 1.4
  const seg = (a: number, b: number) => {
    box(ctx, b - a, LOW, 0.3, wall, (a + b) / 2, LOW / 2, fz)
    box(ctx, b - a, 0.08, 0.4, trim, (a + b) / 2, LOW + 0.04, fz)
    block(ctx, (a + b) / 2, fz, b - a, 0.3)
  }
  seg(-W / 2, -gap)
  seg(gap, W / 2)
  for (const s of [-1, 1]) box(ctx, 0.3, 2.3, 0.4, trim, gap * s, 1.15, fz)
  box(ctx, gap * 2 + 0.3, 0.3, 0.4, trim, 0, 2.3, fz)
  flat(ctx, gap * 2, 1.1, '#e0a45c', 0, 0.09, fz - 0.6)
  const glass = glow(ctx, '#cfe9f7')
  const win = (x: number, z: number, side: 'back' | 'left') => {
    const g = grp(ctx, x, z, side === 'back' ? 0 : Math.PI / 2)
    box(ctx, 1.9, 1.5, 0.08, trim, 0, 1.55, 0, g)
    box(ctx, 1.66, 1.26, 0.06, glass, 0, 1.55, 0.03, g)
    box(ctx, 0.06, 1.26, 0.08, trim, 0, 1.55, 0.04, g)
    box(ctx, 1.66, 0.06, 0.08, trim, 0, 1.55, 0.04, g)
    box(ctx, 2.1, 0.1, 0.22, trim, 0, 0.77, 0.08, g)
  }
  if (o.windows === 'back' || o.windows === 'both') for (const x of [-W * 0.28, W * 0.28]) win(x, bz + 0.17, 'back')
  if (o.windows === 'left' || o.windows === 'both') for (const z of [-D * 0.19, D * 0.22]) win(lx + 0.17, z, 'left')
  if (o.sign) {
    const t = textTex([{ text: o.sign.title, size: 92, color: o.sign.fg, y: 98 }, { text: o.sign.sub, size: 46, color: o.sign.fg + 'cc', y: 182, weight: 700 }], 640, 240, o.sign.bg, 40)
    board(ctx, t, 3.2, 1.2, 0, H + 0.55, bz + 0.13, 0, trim)
  }
  block(ctx, 0, bz, W, 0.3)
  block(ctx, lx, 0, 0.3, D)
  block(ctx, rx, 0, 0.3, D)
}

// ——— 约饭：星光餐厅 ———
export function restaurant(ctx: Ctx, sign?: Sign) {
  roomShell(ctx, {
    floor: texMat(ctx, checkerTex('#f6e7cf', '#e8a07a', 10)), wall: '#f8ecd6', trim: '#c98a5a', windows: 'left',
    sign: sign ?? { title: '星光餐厅', sub: '约饭 · 一起吃顿好的', bg: '#c9573f', fg: '#fff6e8' },
  })
  // 开放式厨房吧台
  rbox(ctx, 7, 1, 1.1, 0.1, '#b77a4d', -2.5, 0.5, -6.4)
  box(ctx, 7.2, 0.08, 1.25, '#f4ecdc', -2.5, 1.04, -6.4)
  block(ctx, -2.5, -6.4, 7.2, 1.25)
  const food = ['#f4a56b', '#f5d66c', '#97d1ad', '#dc5a64', '#fbfaf6']
  for (let i = 0; i < 6; i++) {
    const x = -5.6 + i * 1.2
    cyl(ctx, 0.2, 0.14, 0.1, '#fbfaf6', x, 1.13, -6.4, 14)
    ball(ctx, 0.15, food[i % 5], x, 1.2, -6.4).scale.y = 0.55
  }
  // 墙上的菜单与搁板
  board(ctx, textTex([{ text: '今日推荐', size: 64, color: '#5b3a22', y: 70 }, { text: '番茄牛腩饭 · 椰子鸡 · 糖水', size: 40, color: '#8a5a3c', y: 160, weight: 700 }], 640, 220, '#fff6e8', 24), 2.8, 0.95, -2.5, 1.9, -7.66, 0, '#c98a5a')
  // 展示冰柜
  rbox(ctx, 1.4, 1.9, 0.9, 0.1, '#fbfaf6', 5.6, 0.95, -7.1)
  box(ctx, 1.1, 1.3, 0.05, glow(ctx, '#d9f1fb'), 5.6, 1.05, -6.64)
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cyl(ctx, 0.07, 0.07, 0.3, food[(i + j) % 5], 5.25 + j * 0.35, 0.62 + i * 0.42, -6.8, 8)
  block(ctx, 5.6, -7.1, 1.4, 0.9)
  roundTable(ctx, -3.5, -2.3, '#f4ecdc', ['#f4a56b', '#f4a56b', '#f4a56b'], '#dc5a64')
  roundTable(ctx, 2, -2.8, '#f4ecdc', ['#97d1ad', '#97d1ad', '#97d1ad', '#97d1ad'], '#fbfaf6')
  roundTable(ctx, 4.6, 2.4, '#f4ecdc', ['#f5d66c', '#f5d66c', '#f5d66c'], '#dc5a64')
  roundTable(ctx, -1.8, 2.8, '#f4ecdc', ['#ee93ab', '#ee93ab', '#ee93ab', '#ee93ab'], '#fbfaf6')
  // 靠窗卡座
  sofa(ctx, -6.9, 0.6, Math.PI / 2, 2.6, '#e8a07a')
  desk(ctx, -5.8, 0.6, Math.PI / 2, 2, 0.8, '#c98a5a')
  // 桌上的小火锅冒着热气
  for (const [x, z] of [[-3.5, -2.3], [2, -2.8], [4.6, 2.4], [-1.8, 2.8]] as const) {
    cyl(ctx, 0.22, 0.18, 0.14, '#4c4f58', x, 0.89, z, 14)
    cyl(ctx, 0.2, 0.2, 0.02, '#e0565f', x, 0.96, z, 14)
  }
  plant(ctx, -7, -7, 1.1)
  plant(ctx, 7, -7, 1, '#5179bd')
  plant(ctx, -7, 7, 0.9)
  // 门口的菜单立牌
  const easel = grp(ctx, 6.6, 6.4, -0.5)
  for (const s of [-1, 1]) box(ctx, 0.06, 1.5, 0.06, '#8a5a3c', 0.35 * s, 0.75, 0, easel).rotation.x = -0.12
  board(ctx, textTex([{ text: '欢迎光临', size: 54, color: '#fff6e8', y: 70 }, { text: '约饭 2 人起', size: 40, color: '#ffe680', y: 150 }], 320, 220, '#33634e', 18), 0.9, 0.65, 0, 1.0, 0.06, 0, '#8a5a3c', easel)
  round(ctx, 6.6, 6.4, 0.4)
}

// ——— 自习：静谧图书馆 ———
export function library(ctx: Ctx) {
  roomShell(ctx, {
    floor: texMat(ctx, woodTex(4, 4)), wall: texMat(ctx, brickTex(8, 1.4)), trim: '#f4ecdc', windows: 'left',
    sign: { title: '静谧图书馆', sub: '自习 · 安静陪伴', bg: '#33634e', fg: '#f4ecdc' },
  })
  libraryContent(ctx)
}

/** 自习区的书架、长桌与阅读角（不含墙），16×16 */
export function libraryContent(ctx: Ctx) {
  for (const x of [-5.6, -2.6, 2.6, 5.6]) bookshelf(ctx, x, -7.3, 2.8)
  for (const z of [-1.2, 5.2]) bookshelf(ctx, -7.3, z, 2.6, Math.PI / 2)
  // 两张长桌
  for (const z of [-3, 1.8]) {
    const g = desk(ctx, 1, z, 0, 5.2, 1.4, '#c98a5a')
    deskLamp(ctx, -1.5, 0.79, 0, '#33634e', g)
    deskLamp(ctx, 1.5, 0.79, 0, '#33634e', g)
    books(ctx, -0.6, 0.79, 0.2, 3, g)
    books(ctx, 2.2, 0.79, -0.2, 2, g)
    for (const x of [-1.8, 0, 1.8]) {
      chair(ctx, 1 + x, z - 1.05, 0, '#97d1ad')
      chair(ctx, 1 + x, z + 1.05, Math.PI, '#97d1ad')
      round(ctx, 1 + x, z - 1.05, 0.26)
      round(ctx, 1 + x, z + 1.05, 0.26)
    }
  }
  // 地球仪
  cyl(ctx, 0.25, 0.3, 0.1, '#8a5a3c', 5.8, 0.05, 5.6, 12)
  cyl(ctx, 0.04, 0.04, 0.9, '#8a5a3c', 5.8, 0.5, 5.6, 6)
  ball(ctx, 0.42, '#8cbce8', 5.8, 1.3, 5.6)
  ball(ctx, 0.2, '#9fd27a', 5.95, 1.42, 5.85).scale.set(1, 0.6, 0.4)
  round(ctx, 5.8, 5.6, 0.45)
  // 阅读角
  flat(ctx, 3, 2.4, '#e8c9a6', -5, 0.1, 4.3)
  sofa(ctx, -5, 3.6, 0, 2.2, '#5179bd')
  plant(ctx, -7, -7, 1.1)
  plant(ctx, 7, -6.9, 1.1, '#33634e')
  board(ctx, textTex([{ text: '请保持安静', size: 46, color: '#33634e', y: 60 }], 320, 120, '#f4ecdc', 18), 1.3, 0.5, 6.3, 1.2, 1, -Math.PI / 2, '#8a5a3c')
}

// ——— 考研：冲刺自习室，堆满试卷 ———
export function examRoom(ctx: Ctx) {
  roomShell(ctx, {
    floor: texMat(ctx, woodTex(4, 4, ['#efdcbc', '#e8d2ae', '#f2e2c6', '#e5cda6'])), wall: '#dcefe3', trim: '#4ba9a2', windows: 'left',
    sign: { title: '考研冲刺室', sub: '考研 · 一起上岸', bg: '#dc5a64', fg: '#fff6e8' },
  })
  examContent(ctx)
}

/** 考研区：白板、倒计时标语和堆满试卷的书桌（不含墙），16×16 */
export function examContent(ctx: Ctx) {
  board(ctx, whiteboardTex(), 5.2, 2, 1.5, 1.45, -7.66, 0, '#9aa3ad')
  // 挂钟
  cyl(ctx, 0.45, 0.45, 0.08, '#fbfaf6', -4.6, 1.9, -7.62, 24).rotation.x = Math.PI / 2
  box(ctx, 0.04, 0.32, 0.03, '#2c2b31', -4.6, 1.98, -7.56)
  box(ctx, 0.24, 0.04, 0.03, '#2c2b31', -4.5, 1.9, -7.56)
  board(ctx, textTex([{ text: '一战成硕 · 金榜题名', size: 64, color: '#ffe680', y: 66 }], 1024, 132, '#c9373f', 10), 5, 0.65, -7.66, 2.1, 0.5, Math.PI / 2, '#c9373f')
  for (const x of [-3.4, 0.2, 3.8]) for (const z of [-3.6, -0.2, 3.2]) {
    const g = desk(ctx, x, z, 0, 1.5, 0.75)
    papers(ctx, -0.35, 0.79, 0, 0.3 + Math.abs(((x * 3 + z) | 0) % 5) * 0.05, g)
    papers(ctx, 0.25, 0.79, 0.05, 0.12 + Math.abs(Math.sin(x + z)) * 0.3, g)
    deskLamp(ctx, 0.55, 0.79, -0.2, '#4ba9a2', g)
    chair(ctx, x, z + 0.75, Math.PI, '#4ba9a2')
    round(ctx, x, z + 0.75, 0.26)
  }
  // 角落的试卷山
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) papers(ctx, -6.4 + j * 0.45, 0.08, -6.3 + (i % 2) * 0.5, 0.4 + ((i * 3 + j) % 4) * 0.35)
  block(ctx, -6, -6.1, 1.6, 1.2)
  // 地上散落的试卷
  for (let i = 0; i < 14; i++) {
    const p = flat(ctx, 0.36, 0.48, '#fbfaf6', Math.sin(i * 2.7) * 6, 0.095 + i * 0.0005, 5.6 + Math.cos(i * 1.9) * 1.6)
    p.rotation.z = i * 0.9
  }
  plant(ctx, 7, -7, 1)
}

// ——— 语言：模拟联合国会场 ———
export function unRoom(ctx: Ctx, sign?: Sign) {
  roomShell(ctx, {
    floor: texMat(ctx, carpetTex('#3f5f9e', '#f5d66c')), wall: '#f2e9d8', trim: '#b38b5d', windows: 'left',
    sign: sign ?? { title: '模拟联合国', sub: '语言 · 世界在这里对话', bg: '#2d5aa8', fg: '#fbfaf6' },
  })
  board(ctx, worldMapTex(), 6, 2.45, 0, 1.5, -7.66, 0, '#b38b5d')
  // 主席台
  rbox(ctx, 2.6, 1.05, 0.9, 0.08, '#8a5a3c', 0, 0.52, -6.4)
  cyl(ctx, 0.36, 0.36, 0.02, '#8cbce8', 0, 0.75, -5.94, 24).rotation.x = Math.PI / 2
  cyl(ctx, 0.015, 0.015, 0.35, '#2c2b31', 0.6, 1.22, -6.4, 6)
  block(ctx, 0, -6.4, 2.6, 0.9)
  const flags = ['#dc5a64', '#5179bd', '#f5d66c', '#33634e', '#fbfaf6', '#f4a56b', '#b9a4e3', '#4ba9a2']
  // 马蹄形代表席，开口朝向镜头
  const cx = 0
  const cz = 0.8
  const R = 4.3
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * (0.92 + (i / 7) * 1.16)
    const x = cx + Math.cos(a) * R
    const z = cz + Math.sin(a) * R
    const rot = Math.atan2(cx - x, cz - z)
    const g = desk(ctx, x, z, rot, 1.3, 0.6, '#c98a5a')
    box(ctx, 0.5, 0.15, 0.04, '#fbfaf6', 0, 0.87, 0.24, g)
    cyl(ctx, 0.008, 0.008, 0.35, '#4c4f58', -0.5, 0.96, 0.1, 4, g)
    box(ctx, 0.22, 0.14, 0.01, flags[i], -0.39, 1.06, 0.1, g)
    box(ctx, 0.12, 0.02, 0.18, '#fbfaf6', 0.25, 0.8, -0.05, g)
    const sx = cx + Math.cos(a) * (R + 0.8)
    const sz = cz + Math.sin(a) * (R + 0.8)
    chair(ctx, sx, sz, rot, '#2d5aa8')
    round(ctx, sx, sz, 0.26)
  }
  // 沿墙一排旗杆
  for (let i = 0; i < 5; i++) {
    const z = -4.6 + i * 2.1
    cyl(ctx, 0.12, 0.14, 0.1, '#b38b5d', -7.1, 0.05, z, 10)
    cyl(ctx, 0.025, 0.025, 2.4, '#d9bf92', -7.1, 1.2, z, 6)
    const f = box(ctx, 0.02, 0.5, 0.75, flags[(i * 3) % 8], -7.1, 2.1, z + 0.4)
    f.rotation.y = 0.15
    box(ctx, 0.022, 0.12, 0.75, flags[(i * 3 + 4) % 8], -7.1, 2.1, z + 0.4).rotation.y = 0.15
    round(ctx, -7.1, z, 0.18)
  }
  plant(ctx, 7, -7, 1.1, '#2d5aa8')
}

// ——— 运动：体育馆（篮球架 + 足球门） ———
export function gym(ctx: Ctx, sign?: Sign) {
  roomShell(ctx, {
    floor: texMat(ctx, courtTex()), wall: '#e1edf6', trim: '#5179bd', windows: 'left',
    sign: sign ?? { title: '体育馆', sub: '运动 · 出汗才快乐', bg: '#f4a56b', fg: '#fffaf0' },
  })
  // 篮球架：落地底座 + 立柱 + 篮板 + 篮筐
  const hoop = grp(ctx, 0, -6.9)
  rbox(ctx, 1.1, 0.4, 0.9, 0.08, '#314370', 0, 0.2, 0, hoop)
  box(ctx, 0.16, 2.9, 0.16, '#314370', 0, 1.65, 0, hoop)
  box(ctx, 0.12, 0.12, 0.9, '#314370', 0, 3.0, 0.4, hoop)
  box(ctx, 1.8, 1.1, 0.06, '#fbfaf6', 0, 3.1, 0.85, hoop)
  box(ctx, 0.6, 0.45, 0.07, '#dc5a64', 0, 2.95, 0.86, hoop)
  box(ctx, 0.5, 0.35, 0.08, '#fbfaf6', 0, 2.95, 0.86, hoop)
  const rim = put(ctx, new THREE.TorusGeometry(0.23, 0.022, 6, 18), '#f4733f', 0, 2.62, 1.12, hoop)
  rim.rotation.x = Math.PI / 2
  const netMat = new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.85 })
  ctx.mats.push(netMat)
  const net = put(ctx, new THREE.CylinderGeometry(0.23, 0.15, 0.4, 10, 2, true), netMat, 0, 2.42, 1.12, hoop)
  net.userData.noOutline = true
  net.castShadow = false
  block(ctx, 0, -6.9, 1.1, 0.9)
  // 足球门：靠左墙，球门朝向场内
  const goal = grp(ctx, -6.9, 3, Math.PI / 2)
  for (const s of [-1, 1]) {
    cyl(ctx, 0.05, 0.05, 1.5, '#fbfaf6', 1.4 * s, 0.75, 0.4, 8, goal)
    cyl(ctx, 0.03, 0.03, 1.1, '#e8e8e8', 1.4 * s, 0.75, -0.15, 6, goal).rotation.x = 0.6
  }
  cyl(ctx, 0.05, 0.05, 2.9, '#fbfaf6', 0, 1.5, 0.4, 8, goal).rotation.z = Math.PI / 2
  const goalNet = put(ctx, new THREE.BoxGeometry(2.8, 1.45, 0.9, 8, 4, 3), netMat, 0, 0.74, -0.05, goal)
  goalNet.userData.noOutline = true
  goalNet.castShadow = false
  block(ctx, -6.9, 3, 1.1, 3)
  // 球与器材
  const bb = ball(ctx, 0.15, '#f4733f', 1.6, 0.24, -3)
  bb.userData.noOutline = false
  ball(ctx, 0.14, '#fbfaf6', -4.3, 0.23, 2.8)
  for (let i = 0; i < 5; i++) ball(ctx, 0.05, '#2c2b31', -4.3 + Math.cos(i * 1.26) * 0.11, 0.25 + Math.sin(i * 1.26) * 0.11, 2.92)
  const rack = grp(ctx, 5.8, -6.6)
  box(ctx, 1.8, 0.06, 0.6, '#8a5a3c', 0, 0.5, 0, rack)
  box(ctx, 1.8, 0.06, 0.6, '#8a5a3c', 0, 0.05, 0, rack)
  for (const s of [-1, 1]) box(ctx, 0.06, 0.9, 0.6, '#8a5a3c', 0.88 * s, 0.45, 0, rack)
  for (let i = 0; i < 4; i++) ball(ctx, 0.15, ['#f4733f', '#fbfaf6', '#f5d66c', '#f4733f'][i], -0.6 + i * 0.4, 0.68, 0, rack)
  block(ctx, 5.8, -6.6, 1.8, 0.6)
  // 观众长凳
  for (let i = 0; i < 2; i++) {
    rbox(ctx, 4, 0.4 + i * 0.4, 0.7, 0.06, i ? '#5179bd' : '#8cbce8', 4.6, 0.2 + i * 0.2, 6.6 - i * 0.7)
  }
  block(ctx, 4.6, 6.25, 4, 1.4)
  for (const [x, z] of [[-5.8, 0.6], [-5.8, 5.4], [-3.4, 3]] as const) cyl(ctx, 0.02, 0.16, 0.35, '#f4733f', x, 0.25, z, 10)
}

// ——— 娱乐：电竞房 ———
export function esports(ctx: Ctx, sign?: Sign) {
  roomShell(ctx, {
    floor: texMat(ctx, darkGridTex()), wall: '#463a69', trim: '#ff7bc8',
    sign: sign ?? { title: '电竞房', sub: '娱乐 · 五排开黑', bg: '#1c1730', fg: '#7af3ff' },
  })
  board(ctx, screenTex(), 6, 2.4, 0, 1.55, -7.66, 0, '#1c1730', undefined, true)
  // 霓虹灯条
  box(ctx, 15.5, 0.06, 0.06, glow(ctx, '#7af3ff'), 0.2, 2.6, -7.66)
  box(ctx, 0.06, 0.06, 15.5, glow(ctx, '#ff7bc8'), -7.66, 2.6, 0.2)
  box(ctx, 15.5, 0.05, 0.05, glow(ctx, '#ff7bc8'), 0.2, 0.3, -7.66)
  // 一排电竞桌
  const chairs = ['#dc5a64', '#5179bd', '#4ba9a2', '#f5d66c']
  ;[-4.8, -1.8, 1.2, 4.2].forEach((z, i) => {
    const g = desk(ctx, -6.6, z, Math.PI / 2, 2.2, 0.9, '#2c2b31')
    box(ctx, 2.2, 0.03, 0.9, glow(ctx, i % 2 ? '#7af3ff' : '#ff7bc8'), 0, 0.72, 0, g).scale.set(1.002, 1, 1.002)
    for (const s of [-1, 1]) {
      box(ctx, 0.85, 0.5, 0.05, '#1c1730', 0.5 * s, 1.25, -0.25, g)
      put(ctx, new THREE.PlaneGeometry(0.78, 0.44), texMat(ctx, monitorTex(i + (s > 0 ? 1 : 0)), true), 0.5 * s, 1.25, -0.22, g).userData.noOutline = true
      box(ctx, 0.06, 0.25, 0.06, '#1c1730', 0.5 * s, 0.92, -0.28, g)
      box(ctx, 0.5, 0.025, 0.16, glow(ctx, '#b9a4e3'), 0.5 * s, 0.81, 0.12, g)
    }
    // 电竞椅
    const c = grp(ctx, -5.6, z + 0.5, -Math.PI / 2)
    cyl(ctx, 0.3, 0.3, 0.05, '#2c2b31', 0, 0.05, 0, 10, c)
    cyl(ctx, 0.04, 0.04, 0.4, '#2c2b31', 0, 0.28, 0, 6, c)
    rbox(ctx, 0.55, 0.12, 0.55, 0.05, chairs[i], 0, 0.52, 0, c)
    rbox(ctx, 0.55, 0.85, 0.12, 0.06, chairs[i], 0, 1.0, -0.26, c)
    rbox(ctx, 0.3, 0.12, 0.13, 0.04, '#2c2b31', 0, 1.33, -0.24, c)
    round(ctx, -5.6, z + 0.5, 0.32)
  })
  // 看大屏的沙发
  sofa(ctx, 0.6, -2.4, Math.PI, 3.2, '#7b5bd1')
  rbox(ctx, 1.6, 0.35, 0.8, 0.08, '#2c2b31', 0.6, 0.18, -4.1)
  for (let i = 0; i < 3; i++) cyl(ctx, 0.05, 0.05, 0.12, ['#f4733f', '#7af3ff', '#f5d66c'][i], 0.1 + i * 0.4, 0.42, -4.1, 8)
  block(ctx, 0.6, -4.1, 1.6, 0.8)
  // 街机
  for (const [x, col] of [[4.6, '#dc5a64'], [6.3, '#4ba9a2']] as const) {
    const g = grp(ctx, x, -6.9)
    rbox(ctx, 1.1, 1.9, 0.9, 0.08, col, 0, 0.95, 0, g)
    put(ctx, new THREE.PlaneGeometry(0.8, 0.6), texMat(ctx, monitorTex(x > 5 ? 2 : 1), true), 0, 1.35, 0.47, g).userData.noOutline = true
    box(ctx, 1.0, 0.15, 0.5, shade(col, 0.8), 0, 0.95, 0.5, g)
    ball(ctx, 0.05, '#f5d66c', -0.2, 1.06, 0.55, g)
    ball(ctx, 0.04, '#7af3ff', 0.15, 1.05, 0.55, g)
    box(ctx, 1.1, 0.25, 0.9, glow(ctx, '#ffe680'), 0, 1.85, 0.01, g).scale.set(0.98, 1, 0.98)
    block(ctx, x, -6.75, 1.1, 1.2)
  }
  // 懒人沙发
  for (const [x, z, c] of [[3.6, 3, '#ff7bc8'], [5.4, 4.4, '#7af3ff'], [2.6, 5.2, '#f5d66c']] as const) {
    ball(ctx, 0.5, c, x, 0.32, z).scale.set(1, 0.65, 1)
    round(ctx, x, z, 0.5)
  }
}
