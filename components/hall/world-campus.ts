import * as THREE from 'three'

import { OUTDOOR, ROOMS, type RoomId } from '@/lib/hall-zones'
import {
  arcSlab, building, bus, drum, ellipseRing, entrance, facadeSign, fireTruck, fmat, gableRoof, hipRoof, link, ltree, mass,
  nameStone, palm, pod, roof, shrub,
} from './world-campus-kit'
import { bench, block, board, box, cyl, flat, flowers, glow, grp, lampPost, round, textTex, texMat, type Ctx } from './world-kit'
import { mall, taxi } from './world-rooms-b'
import { departuresTex, grassTex, hillTex, plazaTex, roadTex, sandTex, seaTex, sidewalkTex, trackTex, zebraTex } from './world-textures'

// 黎安国际教育创新试验区启动区的 Q 版地图
// 按总平面图的相对位置排布：海边是图书馆和滨海体育场，往里依次是各大学专享区、公共教学共享带、学生生活区、教师公寓，最后是山
// 道路比真实的短很多，楼与楼挨得更紧凑

const H_ROADS: { z: number; w: number }[] = [{ z: -30, w: 6 }, { z: -9.5, w: 5 }, { z: 12.5, w: 5 }, { z: 35.5, w: 5 }]
const V_ROADS = [-106, -80, -54, -27, 11, 44, 72, 102.5]
const V_W = 5
const X0 = OUTDOOR.minX - 2
const X1 = OUTDOOR.maxX + 2

/** 室内房间门口（房间前墙正中） */
const roomDoor = (id: RoomId) => ({ x: ROOMS[id].x, z: ROOMS[id].z + ROOMS[id].d / 2 - 0.8 })

export function campus(ctx: Ctx) {
  ground(ctx)
  roads(ctx)
  coast(ctx)
  colleges(ctx)
  shared(ctx)
  living(ctx)
  teachers(ctx)
  plazaRing(ctx)
  taxiStand(ctx)
  busDepot(ctx)
  hills(ctx)
  streetTrees(ctx)
}

// ——— 地面、海、沙滩 ———
function ground(ctx: Ctx) {
  flat(ctx, 420, 140, texMat(ctx, grassTex(105, 35)), 0, 0, 12).receiveShadow = true
  const sea = texMat(ctx, seaTex(52, 14))
  flat(ctx, 420, 110, sea, 0, 0.01, -111)
  const map = (sea as THREE.MeshToonMaterial).map!
  ctx.tickers.push((t) => {
    map.offset.set(Math.round(t * 2) / 64, Math.round(Math.sin(t * 0.7) * 2) / 64)
  })
  flat(ctx, 420, 7, texMat(ctx, sandTex(105, 2)), 0, 0.02, -52.5)
  // 浪花线
  for (let i = 0; i < 40; i++) flat(ctx, 3 + (i % 3), 0.25, glow(ctx, '#e8f7fa'), -200 + i * 10.3, 0.03, -56.2 - (i % 2) * 0.5)
}

// ——— 道路：柏油路 + 人行道 + 路口斑马线 ———
function roads(ctx: Ctx) {
  const zebra = texMat(ctx, zebraTex())
  const walk = (len: number) => texMat(ctx, sidewalkTex(len, 1.4))
  for (const r of H_ROADS) {
    const len = X1 - X0
    flat(ctx, len, r.w, texMat(ctx, roadTex(len)), 0, 0.05, r.z)
    for (const s of [-1, 1]) flat(ctx, len, 1.4, walk(len), 0, 0.03, r.z + s * (r.w / 2 + 0.7))
  }
  const zTop = H_ROADS[0].z
  const zBot = H_ROADS[H_ROADS.length - 1].z
  for (const x of V_ROADS) {
    const len = zBot - zTop
    const m = flat(ctx, len, V_W, texMat(ctx, roadTex(len)), x, 0.051, (zTop + zBot) / 2)
    m.rotation.z = Math.PI / 2
    for (const s of [-1, 1]) {
      const w = flat(ctx, len, 1.4, walk(len), x + s * (V_W / 2 + 0.7), 0.035, (zTop + zBot) / 2)
      w.rotation.z = Math.PI / 2
    }
    for (const r of H_ROADS) {
      flat(ctx, V_W, r.w, '#868a93', x, 0.056, r.z)
      for (const s of [-1, 1]) {
        flat(ctx, V_W - 0.6, 1.1, zebra, x, 0.058, r.z + s * (r.w / 2 + 0.55)).rotation.z = Math.PI / 2
        flat(ctx, 1.1, r.w - 0.6, zebra, x + s * (V_W / 2 + 0.55), 0.058, r.z)
      }
    }
  }
  // 路灯
  for (const r of H_ROADS) for (let x = -120; x <= 120; x += 26) lampPost(ctx, x + 6, r.z - r.w / 2 - 1.2)
}

// ——— 海边：湿地、栈桥、滨海体育场、图书馆、黎安书院 ———
function coast(ctx: Ctx) {
  // 西侧的湿地鱼塘
  for (let i = 0; i < 7; i++) {
    const x = -124 + i * 6.4
    const z = -44 + (i % 2) * 3
    box(ctx, 5.4, 0.1, 4, '#d9c9a5', x, 0.02, z).userData.noOutline = true
    flat(ctx, 4.8, 3.4, glow(ctx, '#a9dbe8'), x, 0.08, z)
    block(ctx, x, z, 5, 3.6)
  }
  // 栈桥伸进海里
  box(ctx, 2.2, 0.3, 18, '#c49a6c', -98, 0.15, -63)
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) cyl(ctx, 0.12, 0.12, 1.4, '#8a5a3c', -98 + s * 1, -0.3, -55 - i * 3, 6)
  cyl(ctx, 2.6, 2.6, 0.3, '#c49a6c', -98, 0.15, -73, 16)

  stadium(ctx)
  library(ctx)

  // 黎安书院：一圈低矮的白墙坡顶院落
  const g = building(ctx, 18, 34, -47, -37, 3.4, '黎安书院')
  for (const [x, z, w, d] of [[26, -46, 16, 2], [19, -42, 2, 8], [33, -42, 2, 8], [22, -38, 6, 2], [30, -38, 6, 2]] as const) {
    mass(ctx, g, x, z, w, d, 2.2, 'punch')
    gableRoof(ctx, g, x, z, w, d, 2.2, 1, '#4a5368')
  }
  flat(ctx, 10, 6, texMat(ctx, plazaTex(2.5, 1.5)), 26, 0.06, -42, g)
  ltree(ctx, 26, -42, 1.2, undefined, false)

  // 滨海绿地：椰子树与步道
  for (let i = 0; i < 46; i++) {
    const x = -126 + i * 5.6
    if (x > -70 && x < -10) continue
    const z = -48 + ((i * 7) % 5) * 0.9
    if (x > 16 && x < 36) continue
    palm(ctx, x, z, 1 + (i % 3) * 0.12)
  }
  for (const x of [-8, 2, 44, 60, 76, 92, 108]) bench(ctx, x, -36, Math.PI, '#c98a5a')
  for (let i = 0; i < 30; i++) flowers(ctx, -120 + i * 8.3, -38.5 + (i % 3), 6, 0.6)
}

function stadium(ctx: Ctx) {
  const cx = -56
  const cz = -42
  const g = building(ctx, cx - 12, cx + 12, cz - 7.5, cz + 7.5, 4.2)
  ellipseRing(ctx, g, fmat(ctx, 'louvre'), cx, cz, 12, 7.5, 1.4, 0, 2.6)
  ellipseRing(ctx, g, '#f4f1ea', cx, cz, 12.2, 7.7, 1.8, 2.6, 0.25)
  ellipseRing(ctx, g, fmat(ctx, 'stand'), cx, cz, 10.6, 6.1, 1.6, 0, 1.7)
  ellipseRing(ctx, g, fmat(ctx, 'stand'), cx, cz, 9.0, 4.5, 0.6, 0, 0.8)
  flat(ctx, 17, 8.4, texMat(ctx, trackTex()), cx, 0.08, cz, g)
  // 面向大海一侧的白色帆形顶棚
  const sail = arcSlab(ctx, g, '#fbfaf6', cx, cz, 8.6, 12.4, Math.PI * 1.05, Math.PI * 1.95, 3.2, 0.3)
  sail.scale.z = 0.62
  sail.position.z = cz
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.1 + i * 0.125)
    cyl(ctx, 0.08, 0.08, 4.4, '#e4e2dc', cx + Math.cos(a) * 12.2, 2.2, cz + Math.sin(a) * 7.6, 6, g)
  }
  const door = entrance(ctx, g, cx, cz + 7.2, '#f4f1ea', 2.6)
  link(ctx, door, roomDoor('stadium'), '滨海体育场')
}

function library(ctx: Ctx) {
  const cx = -24
  const g = building(ctx, cx - 11, cx + 11, -50, -36, 17)
  const louvre = fmat(ctx, 'louvre')
  const grassRoof = '#9ccf6e'
  for (const [x, z, w, d, r, rot] of [[cx - 6.2, -39.6, 9, 5.6, 2.6, 0.35], [cx + 6.2, -39.6, 9, 5.6, 2.6, -0.35], [cx, -46.8, 15, 5, 2.4, 0]] as const) {
    pod(ctx, g, louvre, x, z, w, d, r, 0, 3, rot)
    pod(ctx, g, grassRoof, x, z, w - 0.4, d - 0.4, r - 0.2, 3, 0.14, rot)
    pod(ctx, g, '#f4f1ea', x, z, w + 0.3, d + 0.3, r + 0.15, 2.95, 0.08, rot)
  }
  // 高塔
  pod(ctx, g, fmat(ctx, 'band'), cx, -44, 6, 6, 1.8, 0, 16)
  pod(ctx, g, '#f4f1ea', cx, -44, 6.4, 6.4, 1.9, 16, 0.35)
  const crown = box(ctx, 4.2, 1.4, 4.2, '#e4e2dc', cx, 17, -44, g)
  crown.rotation.x = 0.15
  // 入口的白色镂空门廊
  box(ctx, 6, 3, 0.4, fmat(ctx, 'louvre'), cx, 1.5, -37.2, g)
  const door = entrance(ctx, g, cx, -37, '#f4f1ea', 2.4)
  facadeSign(ctx, g, '国际学习中心暨图书馆', cx, 3.6, -37, 6.6, '#33634e')
  link(ctx, door, roomDoor('library'), '图书馆')
}

// ——— 大学专享区（靠海的一排） ———
function colleges(ctx: Ctx) {
  // 北京邮电大学
  {
    const g = building(ctx, -127.5, -110.5, -24.5, -14.5, 5.5, '北京邮电大学')
    mass(ctx, g, -119, -19.5, 17, 10, 5, 'band')
    roof(ctx, g, -119, -19.5, 17, 10, 5)
    mass(ctx, g, -114, -15.5, 6, 2, 1.2, 'glass')
    nameStone(ctx, '北京邮电大学', -122, -13.8)
  }
  // 电子科技大学：圆形书院 + 板楼
  {
    const g = building(ctx, -102, -84.5, -24.5, -14.5, 6.5, '电子科技大学')
    drum(ctx, g, -97, -19.5, 4.6, 4.2, 'band')
    mass(ctx, g, -88, -19.5, 7, 10, 6, 'band')
    roof(ctx, g, -88, -19.5, 7, 10, 6)
    flat(ctx, 6, 6, '#a9d27a', -97, 4.52, -19.5, g)
    nameStone(ctx, '电子科技大学', -92.5, -13.8)
  }
  // 中国传媒大学：两栋大挑檐的白楼 + 金色裙楼，中间连廊是电竞房入口
  {
    const g = building(ctx, -75, -59, -24, -15, 6.9, '中国传媒大学', 9.4)
    mass(ctx, g, -67, -19.5, 16, 9, 1, 'gold')
    for (const x of [-71.5, -62.5]) {
      mass(ctx, g, x, -20, 6.4, 7, 5.5, 'band', 1)
      box(ctx, 8, 0.4, 8.6, '#d8cbb0', x, 6.7, -19.8, g)
      box(ctx, 7.6, 0.08, 8.2, '#c6b796', x, 6.94, -19.8, g)
    }
    mass(ctx, g, -67, -20.5, 2.6, 5, 2.4, 'glass', 1)
    box(ctx, 5, 0.25, 1.6, '#e8e1d3', -67, 1.12, -16, g)
    facadeSign(ctx, g, '中国传媒大学', -62.5, 4.8, -16.5, 4.6, '#fbfaf6', '#2d5aa8')
    const t = textTex([{ text: '电竞房 · 由此进入', size: 52, color: '#7af3ff', y: 54 }], 420, 100, '#1c1730', 14)
    board(ctx, t, 2.4, 0.56, -67, 2.75, -14.9, 0, '#ff7bc8', g, true)
    const door = entrance(ctx, g, -67, -15.1, '#d8cbb0', 2)
    link(ctx, door, roomDoor('esports'), '中传电竞房')
  }
  // 艺术学院：几栋小体块
  {
    const g = building(ctx, -50, -31, -25, -14.5, 5, '艺术学院')
    mass(ctx, g, -45.5, -21, 8, 7, 4, 'punch')
    roof(ctx, g, -45.5, -21, 8, 7, 4, '#e98c6e')
    mass(ctx, g, -35.5, -19.5, 8, 9, 4.6, 'band')
    roof(ctx, g, -35.5, -19.5, 8, 9, 4.6)
    mass(ctx, g, -45.5, -16, 6, 3, 2, 'cream')
  }
  // 14、13 综合教学用房
  {
    const g = building(ctx, -22, -8, -24.5, -14.5, 4.5, '综合教学楼')
    mass(ctx, g, -15, -19.5, 14, 10, 4, 'band')
    roof(ctx, g, -15, -19.5, 14, 10, 4)
    const h = building(ctx, -4, 6, -24.5, -14.5, 5, '综合教学楼')
    mass(ctx, h, 1, -19.5, 10, 10, 4.5, 'punch')
    roof(ctx, h, 1, -19.5, 10, 10, 4.5)
  }
  // 中央民族大学：灰紫色楼身 + 深色坡顶
  {
    const g = building(ctx, 16.5, 38.5, -24.5, -14.5, 5.6, '中央民族大学')
    mass(ctx, g, 22, -19.5, 10, 10, 4, 'grey')
    gableRoof(ctx, g, 22, -19.5, 10, 10, 4, 1.6, '#4a4f63')
    mass(ctx, g, 33.5, -19.5, 10, 10, 3.6, 'grey')
    gableRoof(ctx, g, 33.5, -19.5, 10, 10, 3.6, 1.5, '#4a4f63')
    nameStone(ctx, '中央民族大学', 28, -13.8)
  }
  // 北京体育大学：红砖楼
  {
    const g = building(ctx, 49, 67, -24.5, -14.5, 5.6, '北京体育大学')
    mass(ctx, g, 58, -19.5, 18, 10, 5, 'brick')
    roof(ctx, g, 58, -19.5, 18, 10, 5, '#f6efe4')
    box(ctx, 18.2, 0.25, 10.2, '#f6efe4', 58, 1, -19.5, g)
    nameStone(ctx, '北京体育大学', 58, -13.8, 0, '#c8573f', '#fbfaf6')
  }
  // 大学生活动中心（其他） + 食堂
  {
    const g = building(ctx, 76, 86, -24, -15, 5)
    mass(ctx, g, 81, -19.5, 10, 9, 4.5, 'punch')
    roof(ctx, g, 81, -19.5, 10, 9, 4.5, '#f5d66c')
    for (const [x, c] of [[77.5, '#ee93ab'], [80, '#8cbce8'], [82.5, '#97d1ad'], [85, '#f5d66c']] as const) box(ctx, 2.2, 4.5, 0.12, c, x - 0.3, 2.25, -15.02, g).scale.x = 0.25
    facadeSign(ctx, g, '大学生活动中心', 81, 3.7, -15, 4.4, '#f4a56b', '#3d2412')
    const door = entrance(ctx, g, 81, -15.1, '#fbf5e6', 2)
    link(ctx, door, roomDoor('activity'), '大学生活动中心')
    const h = building(ctx, 88.5, 97.5, -24, -15, 4, '食堂')
    mass(ctx, h, 93, -19.5, 9, 9, 3.5, 'cream')
    roof(ctx, h, 93, -19.5, 9, 9, 3.5, '#e98c6e')
  }
  // 综合体育中心 · 游泳馆：玻璃馆身 + 拱形屋顶
  {
    const g = building(ctx, 108, 126, -24.5, -14.5, 6.6, '综合体育中心 · 游泳馆')
    mass(ctx, g, 117, -19.5, 18, 10, 4.5, 'glass')
    const arch = cyl(ctx, 5.2, 5.2, 18.4, '#e9eef3', 117, 4.5, -19.5, 16, g)
    arch.rotation.z = Math.PI / 2
    arch.scale.set(1, 1, 1)
    arch.scale.x = 0.4
    box(ctx, 18.6, 0.3, 10.6, '#f4f1ea', 117, 4.6, -19.5, g)
    const door = entrance(ctx, g, 117, -14.6, '#f4f1ea', 2.4)
    link(ctx, door, roomDoor('pool'), '游泳馆')
  }
}

// ——— 公共教学共享带（中心广场所在的一排） ———
function shared(ctx: Ctx) {
  // 学生会堂：圆形柱廊
  {
    const g = building(ctx, -125, -113, -4.5, 7.5, 5.2, '学生会堂')
    drum(ctx, g, -119, 1.5, 5.4, 4.2, 'cream', 0, 24)
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2
      cyl(ctx, 0.22, 0.22, 4.2, '#efe5cf', -119 + Math.cos(a) * 5.9, 2.1, 1.5 + Math.sin(a) * 5.9, 6, g)
    }
    cyl(ctx, 6.2, 6.2, 0.5, '#efe5cf', -119, 4.45, 1.5, 24, g)
    const door = entrance(ctx, g, -119, 6.9, '#efe5cf', 2)
    link(ctx, door, roomDoor('hall'), '学生会堂')
  }
  // 综合体育馆（18）
  {
    const g = building(ctx, -100, -86, -4.5, 7, 7.4, '综合体育馆')
    mass(ctx, g, -93, 1.25, 14, 11.5, 4.5, 'band')
    hipRoof(ctx, g, -93, 1.25, 14, 11.5, 4.5, 2.6, '#7fa7c9')
    const door = entrance(ctx, g, -93, 7, '#f4f1ea', 2.2)
    link(ctx, door, roomDoor('gym'), '综合体育馆')
  }
  // 未来媒体中心：深色玻璃 + 斜切屋顶
  {
    const g = building(ctx, -74.5, -59.5, -4.5, 7, 6.6, '未来媒体中心')
    mass(ctx, g, -67, 1.25, 15, 11.5, 5, 'dark')
    const top = box(ctx, 15.4, 0.6, 11.9, '#2c3550', -67, 5.6, 1.25, g)
    top.rotation.x = -0.12
    box(ctx, 4, 2.2, 0.2, glow(ctx, '#7af3ff'), -64, 3.2, 7.02, g).scale.y = 0.1
  }
  // 公共教学楼（16）：几块体量像孔明锁一样咬合在一起
  {
    const g = building(ctx, -49, -32, -4.5, 7.5, 5.4)
    mass(ctx, g, -40.5, 1.5, 17, 5, 3, 'band')
    mass(ctx, g, -40.5, 1.5, 6, 12, 5, 'band')
    mass(ctx, g, -37.5, -1.5, 11, 4, 2, 'punch', 3)
    roof(ctx, g, -40.5, 1.5, 6, 12, 5, '#f4f1ea', false)
    roof(ctx, g, -45.5, 1.5, 6, 5, 3, '#f4f1ea', false)
    roof(ctx, g, -34, 1.5, 4, 5, 3, '#f4f1ea', false)
    facadeSign(ctx, g, '公共教学楼', -40.5, 4.1, 7.5, 3.8, '#2d5aa8')
    const door = entrance(ctx, g, -40.5, 7.4, '#f4f1ea', 2)
    link(ctx, door, roomDoor('language'), '公共教学楼')
  }
  // 行政综合楼（广场左下）
  {
    const g = building(ctx, -22.5, -10.5, 0, 8, 4.5, '行政综合楼')
    mass(ctx, g, -16.5, 4, 12, 8, 4, 'band')
    roof(ctx, g, -16.5, 4, 12, 8, 4)
  }
  // 行政综合楼（广场右上）与公共实验楼
  {
    const g = building(ctx, 15, 24, -5.5, 2.5, 5, '行政综合楼')
    mass(ctx, g, 19.5, -1.5, 9, 8, 4.5, 'band')
    roof(ctx, g, 19.5, -1.5, 9, 8, 4.5)
    const h = building(ctx, 27.5, 39.5, -5.5, 4.5, 4.5, '公共实验楼')
    mass(ctx, h, 33.5, -0.5, 12, 10, 4, 'punch')
    roof(ctx, h, 33.5, -0.5, 12, 10, 4, '#8cbce8')
  }
  // 1号学生食堂（约饭）
  {
    const g = building(ctx, 50, 66, -3, 6, 4.4)
    mass(ctx, g, 58, 1.5, 16, 9, 3.6, 'cream')
    roof(ctx, g, 58, 1.5, 16, 9, 3.6, '#e98c6e')
    facadeSign(ctx, g, '1号学生食堂', 58, 2.95, 6, 4, '#c9573f')
    const door = entrance(ctx, g, 58, 5.9, '#fbf5e6', 2.2)
    link(ctx, door, roomDoor('canteen'), '1号学生食堂')
  }
  // 田径场（室外，可以在上面走）
  {
    flat(ctx, 22, 12.5, texMat(ctx, trackTex()), 87, 0.07, 1.5)
    const g = building(ctx, 76, 98, -5.2, -4.2, 1.2)
    for (let i = 0; i < 3; i++) box(ctx, 20, 0.4, 0.34, i % 2 ? '#3f7fc8' : '#6ea4e0', 87, 0.2 + i * 0.4, -4.4 - i * 0.3, g)
    ctx.labels.push({ text: '田径运动场', x: 87, y: 2.6, z: 1.5 })
  }
  // 综合体育中心 · 综合体育馆（9-2）
  {
    const g = building(ctx, 108, 126, -4.5, 7.5, 6.4, '综合体育中心 · 体育馆')
    mass(ctx, g, 117, 1.5, 18, 12, 4.6, 'band')
    const arch = cyl(ctx, 6.2, 6.2, 18.4, '#d9e4ee', 117, 4.6, 1.5, 16, g)
    arch.rotation.z = Math.PI / 2
    arch.scale.x = 0.3
    box(ctx, 18.6, 0.3, 12.6, '#f4f1ea', 117, 4.7, 1.5, g)
  }
}

// ——— 学生生活区 ———
function living(ctx: Ctx) {
  const dorm = (x: number, z: number, w: number, d: number, h: number, name?: string, kind: 'dorm' | 'cream' = 'dorm') => {
    const g = building(ctx, x - w / 2, x + w / 2, z - d / 2, z + d / 2, h + 0.4, name)
    mass(ctx, g, x, z, w, d, h, kind)
    roof(ctx, g, x, z, w, d, h, '#f4f1ea', false)
    return g
  }
  dorm(-124.5, 24, 5, 14, 5)
  dorm(-114, 24, 5, 14, 5, '学生宿舍')
  dorm(-96, 20, 12, 5, 5)
  dorm(-90, 28.5, 12, 5, 5, '学生宿舍')
  // 学生生活一区
  dorm(-67, 19.5, 16, 4.5, 6, '学生生活一区')
  dorm(-67, 28.5, 16, 4.5, 6)
  dorm(-46, 20, 8, 5, 5)
  dorm(-46, 28.5, 8, 5, 5)
  {
    const g = building(ctx, -40.5, -31.5, 18, 30, 4, '生活一区食堂')
    mass(ctx, g, -36, 24, 9, 12, 3.5, 'cream')
    roof(ctx, g, -36, 24, 9, 12, 3.5, '#e98c6e')
  }
  // 学生生活二区：宿舍围着中间的广场（拼单）
  dorm(-21, 24, 4, 14, 6, '学生生活二区')
  {
    const g = building(ctx, 1, 8, 17, 23, 4, '生活二区食堂')
    mass(ctx, g, 4.5, 20, 7, 6, 3.5, 'cream')
    roof(ctx, g, 4.5, 20, 7, 6, 3.5, '#e98c6e')
  }
  dorm(4.5, 28.5, 7, 5, 6)
  // 广场：拼单的小摊位
  const sq = new THREE.Group()
  sq.position.set(-10, 0, 24)
  ctx.parent.add(sq)
  const prev = { parent: ctx.parent, ox: ctx.ox, oz: ctx.oz }
  ctx.parent = sq
  ctx.ox = -10
  ctx.oz = 24
  mall(ctx)
  ctx.parent = prev.parent
  ctx.ox = prev.ox
  ctx.oz = prev.oz
  // 「生活二区」的蓝色环形标志
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.18, 6, 18), glow(ctx, '#5aa7ff'))
  ctx.geos.push(ring.geometry)
  ring.position.set(-10, 2.1, 31.4)
  ctx.parent.add(ring)
  nameStone(ctx, '学生生活二区', -10, 31.5, 0, '#f5d66c', '#2d5aa8')

  // 消防站
  {
    const g = building(ctx, 50, 66, 17, 25, 4.6, '消防站')
    mass(ctx, g, 58, 21, 16, 8, 4, 'punch')
    roof(ctx, g, 58, 21, 16, 8, 4, '#d8453b')
    for (let i = 0; i < 3; i++) box(ctx, 3, 2.6, 0.1, '#d8453b', 52.5 + i * 3.6, 1.3, 25.02, g)
    fireTruck(ctx, 56.1, 28.5, 0)
  }
  // 教师公寓（启动期）
  dorm(87, 24, 16, 9, 6, '教师公寓', 'cream')
  dorm(117, 24, 18, 6, 5, '学生宿舍')
}

// ——— 教师住宅与外籍教师公寓（靠山） ———
function teachers(ctx: Ctx) {
  {
    const g = building(ctx, -48, -32, 40.5, 45.5, 5.4, '外籍教师公寓')
    mass(ctx, g, -40, 43, 16, 5, 5, 'cream')
    roof(ctx, g, -40, 43, 16, 5, 5, '#f4f1ea', false)
  }
  for (let i = 0; i < 4; i++) {
    const x = -20 + i * 6.5
    const g = building(ctx, x - 2.2, x + 2.2, 41, 45.4, 4.2, i === 1 ? '教师住宅' : undefined)
    mass(ctx, g, x, 43.2, 4.4, 4.4, 2.8, 'punch')
    gableRoof(ctx, g, x, 43.2, 4.4, 4.4, 2.8, 1.4, '#c8573f')
  }
  for (let i = 0; i < 10; i++) ltree(ctx, 20 + i * 9.5, 43 + (i % 2) * 1.5, 1.1)
  for (let i = 0; i < 8; i++) ltree(ctx, -126 + i * 9, 43 + (i % 2) * 1.5, 1.1)
}

// ——— 中心广场：白色帆形环廊，中间是圆形广场（位于两栋行政综合楼之间） ———
function plazaRing(ctx: Ctx) {
  const cx = 0
  const cz = 1.5
  cyl(ctx, 4.4, 4.4, 0.06, '#e7e3da', cx, 0.03, cz, 32)
  flat(ctx, 7, 7, texMat(ctx, plazaTex(1.75, 1.75)), cx, 0.07, cz).scale.set(0.85, 0.85, 1)
  // 环廊开口朝向镜头（右前方），留出走进去的路
  const a0 = Math.PI * 0.5
  const a1 = Math.PI * 2
  const g = new THREE.Group()
  ctx.parent.add(g)
  arcSlab(ctx, g, '#cfd6cf', cx, cz, 4.4, 5.2, a0, a1, 0, 0.3)
  arcSlab(ctx, g, '#a9cf7d', cx, cz, 5.2, 6, a0, a1, 0, 0.6)
  arcSlab(ctx, g, '#cfd6cf', cx, cz, 6, 6.8, a0, a1, 0, 0.9)
  // 帆形顶棚 + 一圈镂空的白色外壳
  const roofG = g
  arcSlab(ctx, roofG, '#fbfaf6', cx, cz, 5.4, 8.2, a0 - 0.15, a1 + 0.15, 3.2, 0.35)
  arcSlab(ctx, roofG, fmat(ctx, 'louvre'), cx, cz, 7.9, 8.2, a0, a1, 0.9, 2.3)
  for (let i = 0; i <= 18; i++) {
    const a = a0 + ((a1 - a0) * i) / 18
    const x = cx + Math.cos(a) * 8.05
    const z = cz + Math.sin(a) * 8.05
    box(ctx, 0.3, 0.5, 0.3, '#fbfaf6', x, 3.75, z, roofG)
    round(ctx, x, z, 0.5)
  }
  for (let i = 0; i <= 16; i++) {
    const a = a0 + ((a1 - a0) * i) / 16
    round(ctx, cx + Math.cos(a) * 6.3, cz + Math.sin(a) * 6.3, 0.75)
  }
  // 入口步道朝向十字路口
  const walk = flat(ctx, 3, 9, texMat(ctx, plazaTex(0.75, 2.25)), cx + 6.6, 0.065, cz + 6.6)
  walk.rotation.z = Math.PI / 4
  for (const s of [-1, 1]) {
    const a = Math.PI / 4 + s * 0.55
    lampPost(ctx, cx + Math.cos(a) * 9.6, cz + Math.sin(a) * 9.6)
  }
  for (const [x, z] of [[-3, 1.5], [3, -1.5]] as const) flowers(ctx, cx + x * 0.4, cz + z * 0.4, 5, 0.3)
  cyl(ctx, 0.9, 1, 0.5, '#e7e3da', cx, 0.25, cz - 1.2, 16)
  flowers(ctx, cx, cz - 1.2, 10, 0.7)
  round(ctx, cx, cz - 1.2, 1)
}

// ——— 拼车：马路边停着一排出租车 ———
function taxiStand(ctx: Ctx) {
  const z = H_ROADS[2].z
  const cols = ['#f6c945', '#f5d66c', '#7fc6a4', '#f6c945']
  for (let i = 0; i < 6; i++) {
    taxi(ctx, 16 + i * 4.4, z - 1.55, Math.PI / 2, cols[i % 4])
    if (i < 5) taxi(ctx, 18.2 + i * 4.4, z + 1.55, -Math.PI / 2, cols[(i + 1) % 4])
  }
  // 候车亭与招牌
  const s = grp(ctx, 27.5, z - 4.6)
  for (const x of [-1.6, 1.6]) box(ctx, 0.1, 2.3, 0.1, '#4c4f58', x, 1.15, -0.3, s)
  box(ctx, 3.6, 0.12, 1.3, '#f6c945', 0, 2.36, 0, s)
  box(ctx, 2.6, 0.08, 0.45, '#c98a5a', 0, 0.48, -0.15, s)
  board(ctx, textTex([{ text: '出租车拼车点', size: 60, color: '#3d2412', y: 66 }, { text: '机场 · 高铁站 · 市区', size: 36, color: '#5b3a22', y: 140, weight: 700 }], 512, 190, '#f6c945', 20), 2.2, 0.82, 0, 2.95, 0.1, 0, '#4c4f58', s)
  block(ctx, 27.5, z - 4.6, 3.6, 1)
}

// ——— 旅行：公交调度站 ———
function busDepot(ctx: Ctx) {
  flat(ctx, 27, 16, texMat(ctx, plazaTex(6.75, 4)), 27.5, 0.06, 24)
  // 站台雨棚
  for (let i = 0; i < 6; i++) {
    cyl(ctx, 0.12, 0.12, 2.8, '#4c4f58', 16 + i * 4.8, 1.4, 23, 6)
    round(ctx, 16 + i * 4.8, 23, 0.2)
  }
  box(ctx, 26, 0.2, 3, '#4ba9a2', 27.5, 2.9, 23)
  box(ctx, 26, 0.12, 1, '#e8e1d3', 27.5, 0.06, 23)
  bus(ctx, 18.5, 18.6, Math.PI / 2, '#4ba9a2')
  bus(ctx, 28, 18.6, Math.PI / 2, '#f4a56b')
  bus(ctx, 23, 27.6, -Math.PI / 2, '#5179bd')
  // 调度室与发车信息屏
  const h = building(ctx, 34, 40, 27, 31.5, 3.6, '公交调度站')
  mass(ctx, h, 37, 29.25, 6, 4.5, 3, 'punch')
  roof(ctx, h, 37, 29.25, 6, 4.5, 3, '#4ba9a2', false)
  const bd = grp(ctx, 31.5, 25.8)
  for (const s of [-1, 1]) box(ctx, 0.1, 2.2, 0.1, '#4c4f58', 1.05 * s, 1.1, 0, bd)
  board(ctx, departuresTex(), 2.2, 1.2, 0, 2.2, 0.06, 0, '#4c4f58', bd)
  block(ctx, 31.5, 25.8, 2.3, 0.3)
  board(ctx, textTex([{ text: '公交调度站', size: 76, color: '#fbfaf6', y: 72 }, { text: '旅行 · 一起出发去远方', size: 38, color: '#d9f1fb', y: 150, weight: 700 }], 512, 200, '#3f74c9', 22), 2.6, 1, 16.5, 1.7, 30.4, 0.4, '#fbfaf6')
  cyl(ctx, 0.05, 0.05, 1.2, '#4c4f58', 16.5, 0.6, 30.35, 6)
  round(ctx, 16.5, 30.35, 0.3)
  bench(ctx, 21, 31, Math.PI, '#5179bd')
}

// ——— 校园外围：靠镜头一侧的矮山与树林（不挡住人物） ———
function hills(ctx: Ctx) {
  const mat = texMat(ctx, hillTex())
  const hill = (x: number, z: number, r: number, h: number) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), mat)
    m.position.set(x, -h * 0.25, z)
    m.scale.set(r, h, r * 0.8)
    m.receiveShadow = true
    ctx.geos.push(m.geometry)
    ctx.parent.add(m)
  }
  for (let i = 0; i < 22; i++) hill(-190 + i * 18, 64 + (i % 3) * 5, 14 + (i % 4) * 3, 5 + (i % 3) * 2.5)
  for (let i = 0; i < 9; i++) hill(146 + (i % 2) * 6, -40 + i * 12, 10 + (i % 3) * 2, 3 + (i % 2) * 1.5)
  // 远处（海的另一边、西侧）可以高一些
  for (let i = 0; i < 5; i++) hill(-160 - (i % 2) * 10, -40 + i * 22, 18, 12 + (i % 2) * 6)
  for (let i = 0; i < 40; i++) shrub(ctx, -130 + i * 6.6, 49.5 + (i % 2) * 0.6, 1 + (i % 3) * 0.2, i % 5 ? '#6db866' : '#8bc46a')
  for (let i = 0; i < 16; i++) shrub(ctx, 130.5 + (i % 2) * 0.6, -48 + i * 6, 1.1, '#6db866')
}

// ——— 行道树：沿道路两侧，避开路口、门口与已有的物体 ———
function streetTrees(ctx: Ctx) {
  const doors = ctx.doors.filter((d) => d.x < OUTDOOR.maxX + 10)
  const free = (x: number, z: number) => {
    if (doors.some((d) => Math.hypot(d.x - x, d.z - z) < 3.2)) return false
    for (const c of ctx.colliders) {
      if (c.kind === 'circle') {
        if (Math.hypot(c.x - x, c.z - z) < c.r + 0.8) return false
      } else if (x > c.minX - 0.8 && x < c.maxX + 0.8 && z > c.minZ - 0.8 && z < c.maxZ + 0.8) return false
    }
    return true
  }
  const nearCross = (x: number, z: number) => V_ROADS.some((vx) => Math.abs(vx - x) < 4.5) && H_ROADS.some((r) => Math.abs(r.z - z) < 4.6)
  let k = 0
  const plant = (x: number, z: number) => {
    if (x < OUTDOOR.minX + 1 || x > OUTDOOR.maxX - 1 || nearCross(x, z) || !free(x, z)) return
    k++
    if (k % 3 === 0) palm(ctx, x, z, 0.95)
    else ltree(ctx, x, z, 0.9 + (k % 4) * 0.06, k % 7 === 0 ? ['#f3a9bd', '#f7c1cf', '#e98ca5'] : undefined)
  }
  for (const r of H_ROADS) for (let x = -126; x <= 126; x += 5.2) for (const s of [-1, 1]) plant(x + (s > 0 ? 2.6 : 0), r.z + s * (r.w / 2 + 2.0))
  for (const vx of V_ROADS) for (let z = -26; z <= 33; z += 5.2) for (const s of [-1, 1]) plant(vx + s * (V_W / 2 + 2.0), z + (s > 0 ? 2.6 : 0))
}

