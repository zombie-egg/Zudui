import type { Category } from './team'

// 组队大厅的世界布局：十个板块各占一个 16×16 的区域，围着中央广场排布
export type ZoneId = Category | 'plaza'

export type Zone = { id: ZoneId; short: string; place: string; emoji: string; x: number; z: number }

export const ZONE_HALF = 8

// 可行走范围（世界坐标，单位约等于米）
export const WORLD = { width: 80, depth: 60 } as const

export const PLAZA: Zone = { id: 'plaza', short: '广场', place: '中央广场', emoji: '⛲', x: 0, z: 0 }

// 顺序即顶部传送栏的顺序
export const ZONES: Zone[] = [
  { id: '拼车', short: '拼车', place: '校门停车场', emoji: '🚕', x: -10, z: 20 },
  { id: '约饭', short: '约饭', place: '星光餐厅', emoji: '🍜', x: 30, z: 0 },
  { id: '学习搭子', short: '自习', place: '静谧图书馆', emoji: '📚', x: -30, z: -20 },
  { id: '运动搭子', short: '运动', place: '体育馆', emoji: '🏀', x: -30, z: 0 },
  { id: '娱乐搭子', short: '娱乐', place: '电竞房', emoji: '🎮', x: 30, z: -20 },
  { id: '拼单', short: '拼单', place: '拼单商场', emoji: '🛍️', x: 10, z: 20 },
  { id: '语言搭子', short: '语言', place: '模拟联合国', emoji: '🌏', x: 10, z: -20 },
  { id: '考研搭子', short: '考研', place: '考研冲刺室', emoji: '📝', x: -10, z: -20 },
  { id: '旅行搭子', short: '旅行', place: '旅行车站', emoji: '✈️', x: -30, z: 20 },
  { id: '其他搭子', short: '其他', place: '自由空地', emoji: '🌿', x: 30, z: 20 },
]

export const ALL_PLACES: Zone[] = [PLAZA, ...ZONES]

/** 传送落点：广场中央，或房间靠近镜头一侧的入口 */
export function spawnOf(id: ZoneId) {
  if (id === 'plaza') return { x: 0, z: 2.5 }
  const z = ZONES.find((x) => x.id === id) ?? PLAZA
  return { x: z.x + 0.5, z: z.z + 5.2 }
}

export function zoneAt(x: number, z: number): Zone | null {
  for (const zone of ZONES) if (Math.abs(x - zone.x) <= ZONE_HALF && Math.abs(z - zone.z) <= ZONE_HALF) return zone
  if (Math.abs(x) < 18 && Math.abs(z) < 8) return PLAZA
  return null
}
