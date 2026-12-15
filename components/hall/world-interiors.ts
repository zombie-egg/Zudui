import * as THREE from 'three'

import { ball, block, board, bookshelf, box, chair, cyl, flat, glow, grp, plant, put, rbox, round, roundTable, sofa, textTex, texMat, type Ctx } from './world-kit'
import { fmat } from './world-campus-kit'
import { esports, examContent, gym, libraryContent, restaurant, roomShell, unRoom } from './world-rooms-a'
import { checkerTex, poolTex, seatTex, trackTex, woodTex } from './world-textures'

// 每栋能进去的楼的室内。坐标是房间中心的局部坐标，镜头一侧（+x、+z）是矮墙，前墙正中是门口

/** 在子分组里搭一块内容：子分组偏移 (dx, dz)，碰撞体坐标跟着偏移 */
function sub(ctx: Ctx, dx: number, dz: number, build: (c: Ctx) => void) {
  const prev = { parent: ctx.parent, ox: ctx.ox, oz: ctx.oz }
  const g = grp(ctx, dx, dz)
  ctx.parent = g
  ctx.ox += dx
  ctx.oz += dz
  build(ctx)
  ctx.parent = prev.parent
  ctx.ox = prev.ox
  ctx.oz = prev.oz
}

// ——— 国际学习中心暨图书馆：左边自习区，右边考研区，中间一道矮书墙隔开 ———
export function libraryHall(ctx: Ctx) {
  roomShell(ctx, {
    floor: texMat(ctx, woodTex(8.5, 4)), wall: '#f4f1ea', trim: '#c9b48a', windows: 'back', w: 34, d: 16, h: 4.4,
    sign: { title: '国际学习中心暨图书馆', sub: '自习 · 考研 · 安静陪伴', bg: '#33634e', fg: '#f4ecdc' },
  })
  // 中庭回廊：沿后墙的一层白色挑台
  box(ctx, 33.4, 0.22, 1.5, '#fbfaf6', 0, 3.0, -7.0)
  for (let i = 0; i < 34; i++) box(ctx, 0.05, 0.6, 0.05, '#d9d4c8', -16.4 + i, 3.4, -6.3)
  box(ctx, 33.4, 0.07, 0.08, '#c9b48a', 0, 3.72, -6.3)
  sub(ctx, -8.5, 0, libraryContent)
  sub(ctx, 8.5, 0, examContent)
  // 隔断书墙，靠门的一段敞开
  box(ctx, 0.3, 2.6, 11.4, '#a8704a', 0.6, 1.3, -2.3)
  box(ctx, 0.4, 0.12, 11.5, '#c9b48a', 0.6, 2.66, -2.3)
  block(ctx, 0.6, -2.3, 0.4, 11.4)
  for (const [x, z, t, c] of [[-4, 6.6, '自习区', '#33634e'], [4.6, 6.6, '考研区', '#dc5a64']] as const) {
    board(ctx, textTex([{ text: t, size: 64, color: '#fbfaf6', y: 60 }], 256, 120, c, 16), 1.3, 0.6, x, 1.4, z, 0.3, '#8a5a3c')
    cyl(ctx, 0.04, 0.04, 1.1, '#8a5a3c', x, 0.55, z - 0.02, 6)
    round(ctx, x, z, 0.2)
  }
  plant(ctx, -2, 5.6, 1)
  plant(ctx, 2.6, 5.6, 1, '#4ba9a2')
}

// ——— 滨海体育场：草坪 + 红色跑道，后面和左边是蓝色看台，背后是帆形顶棚 ———
export function stadiumBowl(ctx: Ctx) {
  roomShell(ctx, {
    floor: texMat(ctx, checkerTex('#86c766', '#7fbf5e', 20)), wall: fmat(ctx, 'louvre'), trim: '#fbfaf6', w: 40, d: 28, h: 3,
    sign: { title: '滨海体育场', sub: '运动 · 一起出汗', bg: '#2d5aa8', fg: '#fbfaf6' },
  })
  flat(ctx, 30, 17, texMat(ctx, trackTex()), 1, 0.1, 0.5)
  const stand = fmat(ctx, 'stand')
  // 后看台（三排台阶）
  for (let i = 0; i < 3; i++) {
    box(ctx, 37, 1.5 - i * 0.5, 1.2, stand, 0.5, (1.5 - i * 0.5) / 2, -13.1 + i * 1.2)
  }
  block(ctx, 0.5, -11.9, 37, 3.6)
  // 左看台
  for (let i = 0; i < 3; i++) {
    box(ctx, 1.2, 1.5 - i * 0.5, 23, stand, -19.1 + i * 1.2, (1.5 - i * 0.5) / 2, -0.5)
  }
  block(ctx, -17.9, -0.5, 3.6, 23)
  // 帆形顶棚与桅杆
  const sail = box(ctx, 38, 0.25, 4.6, '#fbfaf6', 0.5, 4.4, -12)
  sail.rotation.x = 0.18
  for (const x of [-17, -5, 7, 19]) cyl(ctx, 0.12, 0.12, 4.6, '#d9d4c8', x, 2.3, -13.6, 6)
  // 球门
  for (const s of [-1, 1]) {
    const g = grp(ctx, 1 + s * 8.6, 0.5, s > 0 ? -Math.PI / 2 : Math.PI / 2)
    for (const k of [-1, 1]) cyl(ctx, 0.06, 0.06, 1.3, '#fbfaf6', 1.6 * k, 0.65, 0, 6, g)
    cyl(ctx, 0.06, 0.06, 3.3, '#fbfaf6', 0, 1.3, 0, 6, g).rotation.z = Math.PI / 2
    const net = new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.7 })
    ctx.mats.push(net)
    const n = put(ctx, new THREE.BoxGeometry(3.2, 1.3, 0.9, 6, 3, 2), net, 0, 0.65, -0.45, g)
    n.userData.noOutline = true
    n.castShadow = false
    block(ctx, 1 + s * 8.6, 0.5, 1, 3.3)
  }
  ball(ctx, 0.17, '#fbfaf6', 2.2, 0.27, 1.6)
  // 记分牌
  const sb = grp(ctx, 12, -10.2)
  for (const s of [-1, 1]) box(ctx, 0.15, 3, 0.15, '#4c4f58', 1.3 * s, 1.5, 0, sb)
  board(ctx, textTex([{ text: '黎安 2 : 1 滨海', size: 64, color: '#ffd36b', y: 70 }, { text: 'LI\'AN STADIUM', size: 34, color: '#7af3ff', y: 140 }], 512, 190, '#1c1730', 10), 3, 1.1, 0, 3.4, 0.1, 0, '#4c4f58', sb, true)
  // 跨栏与锥桶
  for (let i = 0; i < 4; i++) {
    const g = grp(ctx, -6 + i * 3.2, 7.4)
    for (const s of [-1, 1]) box(ctx, 0.05, 0.6, 0.05, '#fbfaf6', 0.5 * s, 0.3, 0, g)
    box(ctx, 1.1, 0.12, 0.04, '#dc5a64', 0, 0.62, 0, g)
  }
  for (const [x, z] of [[14, 6], [15, 7.4], [-12, -5]] as const) cyl(ctx, 0.03, 0.17, 0.45, '#f4733f', x, 0.3, z, 8)
}

// ——— 综合体育中心 · 游泳馆：50 米泳道，后面红蓝两色看台 ———
export function poolHall(ctx: Ctx) {
  roomShell(ctx, {
    floor: texMat(ctx, checkerTex('#e9f3f6', '#d5e6ec', 18)), wall: '#e6eef4', trim: '#5179bd', windows: 'left', w: 30, d: 18, h: 3.6,
    sign: { title: '游泳馆', sub: '综合体育中心', bg: '#c9373f', fg: '#fff6e8' },
  })
  // 看台
  box(ctx, 27, 1.2, 1.1, texMat(ctx, seatTex('#d8453b', '#e9eef3')), 0.5, 0.6, -8.0)
  box(ctx, 27, 0.6, 1.1, texMat(ctx, seatTex('#3f7fc8', '#e9eef3')), 0.5, 0.3, -6.9)
  block(ctx, 0.5, -7.45, 27, 2.2)
  board(ctx, textTex([{ text: '更快 · 更高 · 更强 · 更团结', size: 60, color: '#fff6e8', y: 60 }], 1024, 120, '#c9373f', 6), 9, 1, -7, 2.4, -8.6, 0, '#c9373f')
  // 泳池
  const pw = 24
  const pd = 9
  box(ctx, pw + 0.8, 0.12, pd + 0.8, '#fbfaf6', 0, 0.12, 0)
  const water = flat(ctx, pw, pd, texMat(ctx, poolTex(8)), 0, 0.2, 0)
  water.receiveShadow = false
  const ropeCols = ['#d8453b', '#f5d66c', '#3f7fc8']
  for (let i = 1; i < 8; i++) {
    const z = -pd / 2 + (pd / 8) * i
    for (let k = 0; k < 12; k++) box(ctx, pw / 12 - 0.05, 0.07, 0.07, ropeCols[(k + i) % 3], -pw / 2 + (pw / 12) * (k + 0.5), 0.24, z).castShadow = false
  }
  // 出发台
  for (let i = 0; i < 8; i++) {
    const z = -pd / 2 + (pd / 8) * (i + 0.5)
    rbox(ctx, 0.6, 0.55, 0.6, 0.05, '#fbfaf6', -pw / 2 - 0.7, 0.28, z)
    box(ctx, 0.3, 0.2, 0.05, ropeCols[i % 3], -pw / 2 - 0.4, 0.4, z)
  }
  block(ctx, 0, 0, pw + 2, pd + 0.8)
  // 救生椅、浮板
  const lg = grp(ctx, 13.4, -2)
  for (const s of [-1, 1]) box(ctx, 0.08, 1.6, 0.08, '#fbfaf6', 0.35 * s, 0.8, 0, lg)
  box(ctx, 0.8, 0.1, 0.6, '#d8453b', 0, 1.6, 0, lg)
  round(ctx, 13.4, -2, 0.5)
  for (let i = 0; i < 5; i++) box(ctx, 0.5, 0.08, 0.8, ['#f5d66c', '#ee93ab', '#8cbce8'][i % 3], 11.6, 0.1 + i * 0.08, 6.6)
  round(ctx, 11.6, 6.6, 0.5)
  plant(ctx, -13.5, 7, 1)
}

// ——— 学生会堂：舞台 + 一排排红色座椅 ———
export function auditorium(ctx: Ctx) {
  roomShell(ctx, {
    floor: texMat(ctx, woodTex(5, 4, ['#b8824f', '#ad7746', '#c08a57', '#a87142'])), wall: '#efe5cf', trim: '#b38b5d', w: 20, d: 16, h: 3.6,
    sign: { title: '学生会堂', sub: '演出 · 讲座 · 毕业典礼', bg: '#8a2f35', fg: '#fff6e8' },
  })
  rbox(ctx, 14, 0.7, 3.6, 0.08, '#8a5a3c', 0, 0.35, -5.6)
  box(ctx, 14.2, 0.08, 3.7, '#c08a57', 0, 0.72, -5.6)
  block(ctx, 0, -5.6, 14, 3.6)
  // 幕布与大屏
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) box(ctx, 0.5, 3, 0.3, i % 2 ? '#b8323c' : '#a12a33', s * (6.2 - i * 0.45), 1.5 + 0.72, -7.4)
  }
  board(ctx, textTex([{ text: '欢迎来到学生会堂', size: 70, color: '#fff6e8', y: 80 }, { text: '黎安校际 · 一起组队', size: 40, color: '#ffd36b', y: 160 }], 640, 220, '#2c2b31', 10), 6.5, 2.2, 0, 2.6, -7.6, 0, '#2c2b31', undefined, true)
  // 麦克风
  cyl(ctx, 0.02, 0.02, 1.2, '#2c2b31', 1.5, 1.3, -4.5, 6)
  ball(ctx, 0.06, '#4c4f58', 1.5, 1.92, -4.5)
  // 观众席：中间留过道
  const seats = texMat(ctx, seatTex('#c9373f', '#6f452b'))
  for (let r = 0; r < 4; r++) {
    const z = -1.6 + r * 1.6
    for (const s of [-1, 1]) {
      box(ctx, 7, 0.45 + r * 0.08, 0.75, seats, s * 4.8, (0.45 + r * 0.08) / 2, z)
      box(ctx, 7, 0.4, 0.12, '#a12a33', s * 4.8, 0.62 + r * 0.08, z - 0.35)
      block(ctx, s * 4.8, z, 7, 0.8)
    }
  }
  for (const x of [-8.6, 8.6]) cyl(ctx, 0.25, 0.25, 0.2, glow(ctx, '#ffe9a8'), x, 3.4, -4, 10)
}

// ——— 大学生活动中心：乒乓球、钢琴、桌游，想约什么都可以 ———
export function activityRoom(ctx: Ctx) {
  roomShell(ctx, {
    floor: texMat(ctx, woodTex(4, 4)), wall: '#fbe9d2', trim: '#f4a56b', windows: 'left',
    sign: { title: '大学生活动中心', sub: '其他 · 想约什么都可以', bg: '#f4a56b', fg: '#3d2412' },
  })
  // 社团海报墙
  const posters: [string, string][] = [['桌游社', '#5179bd'], ['吉他社', '#dc5a64'], ['摄影社', '#4ba9a2'], ['志愿者', '#f5d66c']]
  posters.forEach(([t, c], i) => board(ctx, textTex([{ text: t, size: 64, color: '#fbfaf6', y: 70 }, { text: '招新中', size: 40, color: '#fff6e8', y: 150 }], 320, 220, c, 18), 1.4, 1, -5.4 + i * 1.8, 1.7, -7.66, 0, '#8a5a3c'))
  // 乒乓球台
  const tt = grp(ctx, 3.2, -3.6)
  box(ctx, 2.7, 0.07, 1.5, '#2d7a5a', 0, 0.76, 0, tt)
  box(ctx, 2.7, 0.012, 0.04, '#fbfaf6', 0, 0.8, 0, tt)
  box(ctx, 0.04, 0.16, 1.55, '#fbfaf6', 0, 0.86, 0, tt)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(ctx, 0.06, 0.73, 0.06, '#4c4f58', 1.2 * sx, 0.37, 0.65 * sz, tt)
  ball(ctx, 0.05, '#f4a56b', 0.6, 0.86, 0.3, tt)
  block(ctx, 3.2, -3.6, 2.8, 1.6)
  // 钢琴
  const pi = grp(ctx, -5.8, -6.6)
  rbox(ctx, 1.8, 1.3, 0.7, 0.05, '#2c2b31', 0, 0.65, 0, pi)
  box(ctx, 1.6, 0.05, 0.3, '#fbfaf6', 0, 0.82, 0.45, pi)
  box(ctx, 0.9, 0.4, 0.35, '#4c4f58', 0, 0.25, 1.0, pi)
  block(ctx, -5.8, -6.4, 1.8, 1.2)
  // 吉他与鼓
  const gu = put(ctx, new THREE.CylinderGeometry(0.28, 0.32, 0.12, 10), '#d9a86a', -3.6, 0.6, -7.2)
  gu.rotation.x = Math.PI / 2 - 0.2
  box(ctx, 0.08, 0.9, 0.05, '#8a5a3c', -3.6, 1.15, -7.15)
  for (const [x, z, r] of [[-6.4, -3.4, 0.35], [-5.6, -3.0, 0.25], [-6.8, -2.4, 0.28]] as const) cyl(ctx, r, r, 0.4, '#dc5a64', x, 0.4 + r * 0.6, z, 12)
  round(ctx, -6.2, -3, 0.9)
  // 桌游桌
  roundTable(ctx, 2.4, 2.2, '#f4ecdc', ['#97d1ad', '#f5d66c', '#ee93ab', '#8cbce8'])
  for (let i = 0; i < 6; i++) box(ctx, 0.14, 0.02, 0.2, ['#dc5a64', '#5179bd', '#f5d66c'][i % 3], 2.1 + (i % 3) * 0.25, 0.83, 2 + Math.floor(i / 3) * 0.3)
  // 懒人沙发与小沙发
  sofa(ctx, -5.6, 3.4, Math.PI / 2, 2.4, '#f4a56b')
  for (const [x, z, c] of [[5.6, 5.4, '#ee93ab'], [6.4, 3.6, '#8cbce8']] as const) {
    ball(ctx, 0.5, c, x, 0.32, z).scale.set(1, 0.65, 1)
    round(ctx, x, z, 0.5)
  }
  bookshelf(ctx, -7.3, 0.4, 2.6, Math.PI / 2, 1.8)
  chair(ctx, -2.6, -1, 0.4, '#f5d66c')
  round(ctx, -2.6, -1, 0.3)
  plant(ctx, 7, -7, 1)
  plant(ctx, -7, 7, 0.9)
}

export const canteen = (ctx: Ctx) => restaurant(ctx, { title: '1号学生食堂', sub: '约饭 · 一起吃顿好的', bg: '#c9573f', fg: '#fff6e8' })
export const languageLab = (ctx: Ctx) => unRoom(ctx, { title: '公共教学楼', sub: '语言 · 语言实验室 & 模联', bg: '#2d5aa8', fg: '#fbfaf6' })
export const cucEsports = (ctx: Ctx) => esports(ctx, { title: '中传电竞房', sub: '娱乐 · 五排开黑', bg: '#1c1730', fg: '#7af3ff' })
export const sportsHall = (ctx: Ctx) => gym(ctx, { title: '综合体育馆', sub: '篮球 · 足球 · 出汗才快乐', bg: '#f4a56b', fg: '#fffaf0' })
