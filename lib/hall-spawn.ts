import { ALL_PLACES, inside, roomAt, zoneAt } from './hall-zones'

type Point = { x: number; z: number }

// 同一房间共用容量（图书馆有两个入口），相同活动类型的不同房间分开计数。
export function areaAt({ x, z }: Point) {
  return roomAt(x, z) ?? zoneAt(x, z)?.id
}

const targets = [
  ...ALL_PLACES.map(place => place.spawn),
  inside('pool'), inside('gym'), inside('hall'),
]
const areas = Array.from(new Set(targets.map(areaAt))).map(id => ({
  id,
  entrances: targets.filter(p => areaAt(p) === id),
  limit: id === 'plaza' ? 20 : id === 'library' ? 10 :
    id === 'stadium' || id === 'gym' || id === 'pool' ? 12 : 15,
}))

export function chooseSpawn(others: Point[], random = Math.random) {
  const counts = new Map<ReturnType<typeof areaAt>, number>()
  for (const p of others) {
    const id = areaAt(p)
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  const loads = areas.map(area => ({ ...area, count: counts.get(area.id) ?? 0 }))
  const available = loads.filter(a => a.count < a.limit)
  // 容量只用于引导出生。全满时选择负载比例最低的地方，仍允许同学进场。
  const pool = available.length ? available : loads
  const score = (a: typeof pool[number]) => available.length ? a.count : a.count / a.limit
  const min = Math.min(...pool.map(score))
  const tied = pool.filter(a => score(a) === min)
  const area = tied[Math.floor(random() * tied.length)]

  // 在原有传送点附近错开站位，避开人群且不跨区。客户端再按真实家具碰撞修正。
  let best = area.entrances[0]
  let clearance = -1
  for (const entrance of area.entrances) {
    for (let i = 0; i < 12; i++) {
      const p = { x: entrance.x + random() * 6 - 3, z: entrance.z - random() * 2.4 }
      if (areaAt(p) !== area.id) continue
      const distance = others.reduce((d, q) => Math.min(d, (p.x - q.x) ** 2 + (p.z - q.z) ** 2), 4)
      if (distance > clearance || (distance === clearance && random() < 0.5)) {
        best = p
        clearance = distance
      }
    }
  }
  return best
}
