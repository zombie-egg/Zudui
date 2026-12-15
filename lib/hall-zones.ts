import type { Category } from './team'

// 组队大厅的世界布局：按「黎安国际教育创新试验区启动区」总平面做成的 Q 版校园
// 室外：x 沿海岸线（西南 → 东北），z 由海边向山里（越大离海越远）
// 室内：每栋能进去的楼都有一个单独的房间，放在远离校园的空地上，进门即传送过去
export type ZoneId = Category | 'plaza'

export type Rect = { x: number; z: number; hw: number; hd: number }

export type Zone = {
  id: ZoneId
  short: string
  place: string
  emoji: string
  /** 场所中心（离线同学默认散落在这附近） */
  x: number
  z: number
  /** 判定「走进了这个场所」的范围 */
  rects: Rect[]
  /** 传送落点 */
  spawn: { x: number; z: number }
  /** 室外名牌的位置（室内场所挂在对应建筑上方） */
  tag: { x: number; y: number; z: number }
}

/** 室外可行走范围 */
export const OUTDOOR = { minX: -128, maxX: 128, minZ: -51, maxZ: 47 } as const

// 室内房间：中心与尺寸（w 为 x 向，d 为 z 向）
export const ROOMS = {
  library: { x: 300, z: 0, w: 34, d: 16 },
  stadium: { x: 420, z: 0, w: 40, d: 28 },
  esports: { x: 520, z: 0, w: 16, d: 16 },
  canteen: { x: 600, z: 0, w: 16, d: 16 },
  language: { x: 680, z: 0, w: 16, d: 16 },
  activity: { x: 760, z: 0, w: 16, d: 16 },
  pool: { x: 850, z: 0, w: 30, d: 18 },
  gym: { x: 940, z: 0, w: 16, d: 16 },
  hall: { x: 1020, z: 0, w: 20, d: 16 },
} as const

export type RoomId = keyof typeof ROOMS

/** 服务端用来限制上报坐标的总范围（室外 + 所有室内） */
export const WORLD = { minX: OUTDOOR.minX, maxX: 1060, minZ: OUTDOOR.minZ, maxZ: OUTDOOR.maxZ } as const

const room = (id: RoomId, dx = 0, w?: number): Rect => {
  const r = ROOMS[id]
  return { x: r.x + dx, z: r.z, hw: (w ?? r.w) / 2, hd: r.d / 2 }
}
/** 室内进门后的落点：靠近镜头一侧的门口 */
export const inside = (id: RoomId, dx = 0) => ({ x: ROOMS[id].x + dx, z: ROOMS[id].z + ROOMS[id].d / 2 - 2 })

export const PLAZA: Zone = {
  id: 'plaza', short: '广场', place: '中心广场', emoji: '⛲', x: 0, z: 1.5,
  rects: [{ x: 0, z: 1.5, hw: 9, hd: 9 }], spawn: { x: 0, z: 2.5 }, tag: { x: -1, y: 6.2, z: -3 },
}

// 顺序即顶部传送栏的顺序
export const ZONES: Zone[] = [
  {
    id: '拼车', short: '拼车', place: '出租车拼车点', emoji: '🚕', x: 27, z: 12.5,
    rects: [{ x: 27.5, z: 12.5, hw: 14, hd: 3.5 }], spawn: { x: 27, z: 12.5 }, tag: { x: 26, y: 4.4, z: 11 },
  },
  {
    id: '约饭', short: '约饭', place: '1号学生食堂', emoji: '🍜', x: ROOMS.canteen.x, z: 0,
    rects: [room('canteen')], spawn: inside('canteen'), tag: { x: 57, y: 7.4, z: -1 },
  },
  {
    id: '学习搭子', short: '自习', place: '图书馆 · 自习区', emoji: '📚', x: ROOMS.library.x - 8.5, z: 0,
    rects: [room('library', -8.5, 17)], spawn: inside('library', -8.5), tag: { x: -31, y: 9, z: -44 },
  },
  {
    id: '运动搭子', short: '运动', place: '滨海体育场', emoji: '🏀', x: ROOMS.stadium.x, z: 0,
    rects: [room('stadium'), room('pool'), room('gym')], spawn: inside('stadium'), tag: { x: -58, y: 6.5, z: -43 },
  },
  {
    id: '娱乐搭子', short: '娱乐', place: '中传电竞房', emoji: '🎮', x: ROOMS.esports.x, z: 0,
    rects: [room('esports')], spawn: inside('esports'), tag: { x: -68, y: 8, z: -21 },
  },
  {
    id: '拼单', short: '拼单', place: '生活二区广场', emoji: '🛍️', x: -10, z: 24,
    rects: [{ x: -10, z: 24, hw: 8, hd: 7 }], spawn: { x: -10, z: 26 }, tag: { x: -11, y: 4.4, z: 20 },
  },
  {
    id: '语言搭子', short: '语言', place: '公共教学楼', emoji: '🌏', x: ROOMS.language.x, z: 0,
    rects: [room('language')], spawn: inside('language'), tag: { x: -41, y: 8, z: -1 },
  },
  {
    id: '考研搭子', short: '考研', place: '图书馆 · 考研区', emoji: '📝', x: ROOMS.library.x + 8.5, z: 0,
    rects: [room('library', 8.5, 17)], spawn: inside('library', 8.5), tag: { x: -17, y: 9, z: -44 },
  },
  {
    id: '旅行搭子', short: '旅行', place: '公交调度站', emoji: '✈️', x: 27, z: 24,
    rects: [{ x: 27.5, z: 24, hw: 14, hd: 8.5 }], spawn: { x: 27.5, z: 25.2 }, tag: { x: 26, y: 5, z: 20 },
  },
  {
    id: '其他搭子', short: '其他', place: '大学生活动中心', emoji: '🌿', x: ROOMS.activity.x, z: 0,
    rects: [room('activity'), room('hall')], spawn: inside('activity'), tag: { x: 80, y: 7, z: -22 },
  },
]

export const ALL_PLACES: Zone[] = [PLAZA, ...ZONES]

/** 传送落点 */
export function spawnOf(id: ZoneId) {
  return (ALL_PLACES.find((x) => x.id === id) ?? PLAZA).spawn
}

const inRect = (r: Rect, x: number, z: number) => Math.abs(x - r.x) <= r.hw && Math.abs(z - r.z) <= r.hd

export function zoneAt(x: number, z: number): Zone | null {
  for (const zone of ZONES) if (zone.rects.some((r) => inRect(r, x, z))) return zone
  if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < 9.5) return PLAZA
  return null
}

/** 某点所在的房间；室外返回 null */
export function roomAt(x: number, z: number): RoomId | null {
  if (x < OUTDOOR.maxX + 20) return null
  for (const [id, r] of Object.entries(ROOMS) as [RoomId, (typeof ROOMS)[RoomId]][]) {
    if (Math.abs(x - r.x) <= r.w / 2 + 1 && Math.abs(z - r.z) <= r.d / 2 + 1) return id
  }
  return null
}
