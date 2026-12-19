import { ALL_PLACES, ROOMS, roomAt, zoneAt, type RoomId, type ZoneId } from './hall-zones'

type Building = { x: number; z: number; w: number; d: number; label: string; doorZ: number }

// 对应 world-campus 的建筑外轮廓。入口在正面中央，doorZ 已计入 entrance 的 0.9 米门垫。
export const mapBuildings: Record<RoomId, Building> = {
  library: { x: -24, z: -43, w: 22, d: 14, label: '图书馆', doorZ: -36.1 },
  stadium: { x: -56, z: -42, w: 24, d: 15, label: '滨海体育场', doorZ: -33.9 },
  esports: { x: -67, z: -19.5, w: 16, d: 9, label: '中传电竞房', doorZ: -14.2 },
  canteen: { x: 58, z: 1.5, w: 16, d: 9, label: '1号学生食堂', doorZ: 6.8 },
  language: { x: -40.5, z: 1.5, w: 17, d: 12, label: '公共教学楼', doorZ: 8.3 },
  activity: { x: 81, z: -19.5, w: 10, d: 9, label: '大学生活动中心', doorZ: -14.2 },
  pool: { x: 117, z: -19.5, w: 18, d: 10, label: '游泳馆', doorZ: -13.7 },
  gym: { x: -93, z: 1.25, w: 14, d: 11.5, label: '综合体育馆', doorZ: 7.9 },
  hall: { x: -119, z: 1.5, w: 12, d: 12, label: '学生会堂', doorZ: 7.8 },
}

/** HallEngine 摇杆坐标变换的逆变换。地图向右为 (+x, -z)，向下为 (+x, +z)。 */
export function mapPoint(x: number, z: number) {
  return { x: (x - z) / Math.SQRT2, y: (x + z) / Math.SQRT2 }
}

/** 角色朝向为 atan2(wx, wz)，地图箭头正上方为 0°，顺时针旋转。 */
export function mapHeading(dir: number) {
  return ((225 - dir * 180 / Math.PI) % 360 + 360) % 360
}

// 室内是远离校园的独立场景。保持缩放等比，让移动方向和箭头在室内仍一致。
function indoorPoint(room: RoomId, x: number, z: number) {
  const r = ROOMS[room]
  const b = mapBuildings[room]
  const scale = Math.min(b.w / r.w, b.d / r.d)
  const dx = Math.max(-r.w / 2, Math.min(r.w / 2, x - r.x))
  const dz = Math.max(-r.d / 2, Math.min(r.d / 2, z - r.z))
  return mapPoint(b.x + dx * scale, b.z + dz * scale)
}

export function mapPose({ x, z, dir }: { x: number; z: number; dir: number }) {
  const room = roomAt(x, z)
  const point = room ? indoorPoint(room, x, z) : mapPoint(x, z)
  const zone = zoneAt(x, z)
  // 运动和其他分类各自跨多个场馆，不能统称为体育场或活动中心。
  const label = room && room !== 'library' ? mapBuildings[room].label :
    zone?.place ?? (room ? mapBuildings[room].label : '校园道路')
  return { ...point, heading: mapHeading(dir), room, label }
}

/** 复用传送栏的顺序和标识。图书馆只有一个室外门，用两侧各自的传送落点区分。 */
export const mapDestinations: { id: ZoneId; label: string; x: number; y: number }[] = ALL_PLACES.map(place => {
  const { x, z } = place.spawn
  const room = roomAt(x, z)
  const point = !room ? mapPoint(place.x, place.z) : room === 'library' ? indoorPoint(room, x, z) :
    mapPoint(mapBuildings[room].x, mapBuildings[room].doorZ)
  return { id: place.id, label: place.place, ...point }
})
