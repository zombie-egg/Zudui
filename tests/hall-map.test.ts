import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { mapBuildings, mapDestinations, mapHeading, mapPoint, mapPose } from '../lib/hall-map'
import { ALL_PLACES, ROOMS, spawnOf, type RoomId } from '../lib/hall-zones'

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`)

test('校园原点和比例保持不变，八个方向与大厅摇杆一致', () => {
  assert.deepEqual(mapPoint(0, 0), { x: 0, y: 0 })
  for (let degrees = 0; degrees < 360; degrees += 45) {
    const angle = degrees * Math.PI / 180
    const sx = Math.sin(angle)
    const sy = -Math.cos(angle)
    const x = (sx + sy) / Math.SQRT2
    const z = (sy - sx) / Math.SQRT2
    const point = mapPoint(x, z)
    near(point.x, sx)
    near(point.y, sy)
    const dir = Math.atan2(x, z)
    near(mapHeading(dir), degrees)
    near(mapHeading(dir - 4 * Math.PI), degrees)
  }
})

test('室外显示真实场所或校园道路，不把室外坐标缩放进房间', () => {
  for (const [x, z, label] of [[0, 1.5, '中心广场'], [27, 12.5, '出租车拼车点'],
    [-10, 24, '生活二区广场'], [27.5, 24, '公交调度站'], [44, -30, '校园道路']] as const) {
    assert.deepEqual(mapPose({ x, z, dir: 0 }), { ...mapPoint(x, z), heading: 225, room: null, label })
  }
})

test('九个独立室内场景映射到对应建筑，室内边缘和门口不会越过外轮廓', () => {
  const centers = {
    library: [-24, -43], stadium: [-56, -42], esports: [-67, -19.5], canteen: [58, 1.5],
    language: [-40.5, 1.5], activity: [81, -19.5], pool: [117, -19.5], gym: [-93, 1.25], hall: [-119, 1.5],
  } satisfies Record<RoomId, [number, number]>
  for (const room of Object.keys(ROOMS) as RoomId[]) {
    const r = ROOMS[room]
    const b = mapBuildings[room]
    const center = mapPose({ x: r.x, z: r.z, dir: Math.PI })
    const expected = mapPoint(...centers[room])
    assert.equal(center.room, room)
    near(center.x, expected.x)
    near(center.y, expected.y)
    near(center.heading, 45)
    if (room !== 'library') assert.equal(center.label, b.label)
    for (const sign of [-1, 1]) {
      const edge = mapPose({ x: r.x + sign * r.w / 2, z: r.z + sign * r.d / 2, dir: 0 })
      const dx = sign * ((edge.x + edge.y) / Math.SQRT2 - b.x)
      const dz = sign * ((edge.y - edge.x) / Math.SQRT2 - b.z)
      assert.ok(dx > 0 && dx <= b.w / 2 + 1e-6)
      assert.ok(dz > 0 && dz <= b.d / 2 + 1e-6)
      near(dx / r.w, dz / r.d)
    }
  }
})

test('11 个目的地与传送入口一致，图书馆两区分开标点', () => {
  assert.deepEqual(mapDestinations.map(d => d.id), ALL_PLACES.map(p => p.id))
  assert.equal(new Set(mapDestinations.map(d => d.x + '/' + d.y)).size, 11)
  for (const d of mapDestinations) {
    const pose = mapPose({ ...spawnOf(d.id), dir: 0 })
    assert.equal(pose.label, d.label)
    if (pose.room === 'library') {
      near(d.x, pose.x)
      near(d.y, pose.y)
    } else if (pose.room) {
      const b = mapBuildings[pose.room]
      const entrance = mapPoint(b.x, b.doorZ)
      near(d.x, entrance.x)
      near(d.y, entrance.y)
    }
  }
  const left = mapPose({ ...spawnOf('学习搭子'), dir: 0 })
  const right = mapPose({ ...spawnOf('考研搭子'), dir: 0 })
  assert.ok(left.x < right.x && left.y < right.y)
  assert.equal(left.label, '图书馆 · 自习区')
  assert.equal(right.label, '图书馆 · 考研区')
})
