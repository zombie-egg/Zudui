import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import {
  advanceCourt, BALL_RADIUS, BLOCK_COOLDOWN, BLOCK_SECONDS, canBlock, canDash, canShoot, chargeShot,
  DASH_COOLDOWN, DASH_DISTANCE, DASH_SECONDS, HOOP, moveOnCourt,
  newCourt, POSSESSION_SECONDS, releaseShot, SHOT_CENTER, SHOT_MS, shotValue, SPOTS, SPOT_SHOTS,
  spotIndex, timingWindow, tryBlock, tryDash, TWO_POINT_RADIUS,
} from '../lib/basketball'
import { basketballDecision, basketballTick, currentBasketball, inviteBasketball } from '../lib/server/basketball'

const sweetSpot = Math.round(SHOT_CENTER * SHOT_MS)
const settle = (c: ReturnType<typeof newCourt>, solo: boolean) => {
  for (let i = 0; i < 150; i++) advanceCourt(c, 1 / 60, solo)
}

test('合适的出手时机能从不同站位进球；过早放手不计分', () => {
  for (const [x, z] of [[0.2, 0.3], [3.65, 2.3], [-3.65, -4.65]]) {
    const c = newCourt(true)
    Object.assign(c.players[0], { x, z })
    assert.ok(chargeShot(c, 0))
    releaseShot(c, 0, sweetSpot, true)
    settle(c, true)
    assert.equal(c.makes, 1)
    assert.equal(c.scores[0], 1)
    assert.equal(c.result, 'made')
  }
  const early = newCourt(true)
  assert.ok(chargeShot(early, 0))
  releaseShot(early, 0, 0, true)
  settle(early, true)
  assert.equal(early.attempts, 1)
  assert.equal(early.makes, 0)
  assert.equal(early.result, 'missed')
})

test('贴防缩小出手窗口，碰撞和场地边界能限制移动', () => {
  const c = newCourt(false)
  const original = timingWindow(c, 0, false)
  Object.assign(c.players[1], { x: c.players[0].x, z: c.players[0].z - 0.7 })
  assert.ok(timingWindow(c, 0, false) < original)
  moveOnCourt(c, 0, { x: 0, z: -1 }, .05, false)
  assert.equal(c.players[0].z, 0.3)
  for (let i = 0; i < 100; i++) moveOnCourt(c, 0, { x: 1, z: 1 }, .05, false)
  assert.equal(c.players[0].x, 3.65)
  assert.equal(c.players[0].z, 2.3)
})

test('压哨球仍结算，1v1 进球连发、投失换发并达到比分后结束', () => {
  const practice = newCourt(true)
  practice.seconds = 0.02
  chargeShot(practice, 0)
  releaseShot(practice, 0, sweetSpot, true)
  settle(practice, true)
  assert.equal(practice.makes, 1)
  assert.equal(practice.finished, true)
  const duel = newCourt(false)
  assert.ok(!chargeShot(duel, 1))
  chargeShot(duel, 0)
  releaseShot(duel, 0, sweetSpot, false)
  settle(duel, false)
  assert.deepEqual(duel.scores, [2, 0])
  assert.equal(duel.turn, 0)
  assert.ok(duel.seconds > POSSESSION_SECONDS - 2)
  assert.ok(chargeShot(duel, 0))
  releaseShot(duel, 0, 0, false)
  settle(duel, false)
  assert.equal(duel.result, 'missed')
  assert.equal(duel.turn, 1)
  duel.scores[1] = 19
  chargeShot(duel, 1)
  releaseShot(duel, 1, sweetSpot, false)
  settle(duel, false)
  assert.equal(duel.finished, true)
  assert.equal(duel.winner, 1)
})

test('双方都可以连续进球，每次重新发球都有完整攻时', () => {
  const c = newCourt(false)
  for (const side of [0, 1] as const) {
    for (const score of [2, 4, 6]) {
      assert.ok(chargeShot(c, side))
      releaseShot(c, side, sweetSpot, false)
      for (let i = 0; i < 180 && c.ball; i++) advanceCourt(c, 1 / 60, false)
      assert.equal(c.scores[side], score)
      assert.equal(c.turn, side)
      assert.equal(c.seconds, POSSESSION_SECONDS)
    }
    advanceCourt(c, c.seconds, false)
    assert.notEqual(c.turn, side)
  }
})

test('房间只允许受邀者接受和参赛者上报，比分由服务器计算', (t) => {
  t.mock.method(Date, 'now', () => now)
  let now = 100_000
  const a = 'campus-a@example.test'
  const b = 'campus-b@example.test'
  const c = 'campus-c@example.test'
  const invite = inviteBasketball(a, b)
  assert.ok(invite.ok)
  const { id } = invite.match
  const idle = { x: 0, z: 0 }
  assert.equal(basketballDecision(c, id, 'accept').ok, false)
  assert.equal(basketballDecision(a, id, 'accept').ok, false)
  assert.equal(basketballDecision(b, id, 'accept').ok, true)
  now += 1600
  assert.equal(basketballTick(c, id, idle, 'press').ok, false)
  basketballTick(b, id, idle, 'press')
  assert.equal(currentBasketball(b)?.court.players[1].charging, false)
  basketballTick(a, id, idle, 'press')
  now += sweetSpot
  basketballTick(a, id, idle, 'release')
  now += 2300
  assert.deepEqual(currentBasketball(b)?.court.scores, [2, 0])
  assert.equal(currentBasketball(b)?.court.turn, 0)
  assert.ok(basketballDecision(b, id, 'leave').ok)
  assert.equal(currentBasketball(a)?.court.winner, 0)
  assert.equal(currentBasketball(a)?.reason, 'left')
})

test('低帧率与网络长帧下绿区出手仍能穿网，同一球只结算一次', () => {
  for (const dt of [1 / 120, 1 / 30, 0.14, 0.5, 2]) {
    for (const x of [-3.65, 0, 3.65]) {
      for (const z of [-4.65, -0.5, 2.3]) {
        const c = newCourt(true)
        Object.assign(c.players[0], { x, z })
        chargeShot(c, 0)
        releaseShot(c, 0, sweetSpot, true)
        for (let t = 0; t < 2.2; t += dt) advanceCourt(c, dt, true)
        assert.equal(c.makes, 1, JSON.stringify({ x, z, dt }))
        assert.equal(c.result, 'made')
        assert.equal(c.ball, null)
      }
    }
  }
})

test('篮板和篮圈在模型坐标处反弹，从下方穿网不算分', () => {
  const c = newCourt(true)
  const drop = { x: 0, y: HOOP.y + 0.28, z: HOOP.z, vx: 0, vy: -4, vz: 0, age: 0, made: false }
  c.ball = { ...drop, x: 0.6, y: 3.2, vy: 0, vz: -5 }
  advanceCourt(c, 0.07, true)
  assert.ok(c.ball.z >= HOOP.board + BALL_RADIUS && c.ball.vz > 0)
  c.ball = { ...drop, x: HOOP.radius }
  advanceCourt(c, 0.04, true)
  assert.ok(c.ball.y >= HOOP.y + HOOP.tube + BALL_RADIUS && c.ball.vy > 0)
  c.ball = { ...drop, y: HOOP.y - 0.1, vy: 4 }
  advanceCourt(c, 0.05, true)
  assert.ok(c.ball.y > HOOP.y)
  assert.equal(c.makes, 0)
})

test('外线计三分，踩线计两分，投出后移动不改变分值', () => {
  const line = HOOP.z + TWO_POINT_RADIUS
  assert.equal(shotValue({ x: 0, z: line }), 2)
  assert.equal(shotValue({ x: 0, z: line + 0.001 }), 3)
  const c = newCourt(false)
  c.players[0].z = line + 0.1
  c.scores[0] = 18
  chargeShot(c, 0)
  releaseShot(c, 0, sweetSpot, false)
  moveOnCourt(c, 0, { x: 0, z: -1 }, 0.2, false)
  assert.equal(shotValue(c.players[0]), 2)
  settle(c, false)
  assert.deepEqual(c.scores, [21, 0])
  assert.equal(c.winner, 0)
})

test('逐帧走到零点时立即清除蓄力并交换球权，不能超时出手', () => {
  const c = newCourt(false)
  chargeShot(c, 0)
  for (let i = 0; i < POSSESSION_SECONDS * 25; i++) advanceCourt(c, 1 / 25, false)
  assert.equal(c.turn, 1)
  assert.equal(c.result, 'clock')
  assert.equal(c.players[0].charging, false)
  releaseShot(c, 0, sweetSpot, false)
  assert.equal(c.attempts, 0)
  assert.equal(c.ball, null)
})

test('主动封盖需要贴近、在球路上、时机准确；落地后有冷却', () => {
  const hold = newCourt(false)
  assert.equal(tryBlock(hold, 0), false)
  assert.equal(tryBlock(hold, 1), true)
  const x = hold.players[1].x
  moveOnCourt(hold, 1, { x: 1, z: 0 }, 0.2, false)
  assert.equal(hold.players[1].x, x)
  advanceCourt(hold, BLOCK_SECONDS, false)
  assert.equal(hold.players[1].blockLeft, 0)
  assert.equal(tryBlock(hold, 1), false)
  advanceCourt(hold, BLOCK_COOLDOWN - BLOCK_SECONDS + 0.01, false)
  assert.equal(canBlock(hold, 1), true)
  for (const [z, delay, blocked] of [
    [-0.7, 0.25, true], [-2.5, 0.25, false], [1.1, 0.25, false], [-0.7, 0.7, false],
  ] as const) {
    const c = newCourt(false)
    Object.assign(c.players[1], { x: 0.2, z })
    chargeShot(c, 0)
    tryBlock(c, 1)
    advanceCourt(c, delay, false)
    releaseShot(c, 0, sweetSpot, false)
    assert.equal(tryBlock(c, 1), false)
    settle(c, false)
    assert.equal(c.result, blocked ? 'blocked' : 'made')
    assert.equal(c.makes, blocked ? 0 : 1)
    assert.equal(c.turn, blocked ? 1 : 0)
  }
})

test('五点挑战固定站位，落球后才换点，十次即结算', () => {
  const c = newCourt(true, 'spots')
  advanceCourt(c, 100, true)
  for (const [i, spot] of SPOTS.entries()) {
    for (let j = 0; j < SPOT_SHOTS; j++) {
      moveOnCourt(c, 0, { x: 1, z: -1 }, 0.5, true)
      assert.equal(c.players[0].x, spot.x)
      assert.equal(c.players[0].z, spot.z)
      assert.ok(chargeShot(c, 0))
      releaseShot(c, 0, sweetSpot, true)
      assert.equal(spotIndex(c), i)
      settle(c, true)
    }
  }
  assert.ok(c.finished)
  assert.equal(c.makes, 10)
  assert.equal(c.attempts, 10)
  assert.equal(canShoot(c, 0), false)
})

test('自由练习不计时，失手清空连中并保留最佳纪录', () => {
  const c = newCourt(true, 'free')
  advanceCourt(c, 10_000, true)
  for (const ms of [sweetSpot, sweetSpot, 0, sweetSpot]) {
    assert.ok(chargeShot(c, 0))
    releaseShot(c, 0, ms, true)
    settle(c, true)
  }
  assert.equal(c.streak, 1)
  assert.equal(c.bestStreak, 2)
  assert.ok(!c.finished)
})

const idle = { x: 0, z: 0 }

test('突破按摇杆锁定方向，整段与逐帧模拟结果一致，不能连续发动或冲刺中投球', () => {
  for (const frames of [1, 6, 16, 32]) {
    const c = newCourt(true, 'free')
    const p = c.players[0]
    const start = { x: p.x, z: p.z }
    assert.ok(tryDash(c, 0, { x: -1, z: 1 }))
    assert.ok(!chargeShot(c, 0))
    for (let i = 0; i < frames; i++) {
      moveOnCourt(c, 0, { x: 1, z: -1 }, DASH_SECONDS / frames, true)
      advanceCourt(c, DASH_SECONDS / frames, true)
    }
    assert.ok(Math.abs(p.x - start.x + DASH_DISTANCE / Math.SQRT2) < 1e-6)
    assert.ok(Math.abs(p.z - start.z - DASH_DISTANCE / Math.SQRT2) < 1e-6)
    assert.equal(p.dashLeft, 0)
    assert.ok(canShoot(c, 0))
    assert.ok(!tryDash(c, 0, idle))
    advanceCourt(c, DASH_COOLDOWN - DASH_SECONDS, true)
    assert.ok(canDash(c, 0))
  }
})

test('自动横切摆脱贴防，正面冲刺不能穿人，边线外的指令不能生效', () => {
  for (const sign of [-1, 1]) {
    const c = newCourt(false)
    const p = c.players[0]
    Object.assign(c.players[1], { x: p.x + sign * 0.35, z: p.z - 0.75 })
    const tight = timingWindow(c, 0, false)
    assert.equal(tryDash(c, 1, idle), false)
    assert.ok(tryDash(c, 0, idle))
    assert.equal(p.dashX, -sign)
    advanceCourt(c, DASH_SECONDS, false)
    assert.ok(timingWindow(c, 0, false) > tight)
  }
  const c = newCourt(false)
  const [p, defender] = c.players
  Object.assign(defender, { x: p.x, z: p.z - 0.95 })
  assert.ok(tryDash(c, 0, { x: 0, z: -1 }))
  advanceCourt(c, 0.5, false)
  assert.ok(p.z >= defender.z + 0.65)
  assert.ok(p.z < 0.3)
  const edge = newCourt(true)
  edge.players[0].x = 3.25
  assert.ok(tryDash(edge, 0, { x: 1, z: 0 }))
  advanceCourt(edge, DASH_COOLDOWN, true)
  assert.equal(edge.players[0].x, 3.65)
  assert.ok(!tryDash(edge, 0, { x: 1, z: 0 }))
  assert.ok(tryDash(edge, 0, idle))
  assert.equal(edge.players[0].dashX, -1)
})

test('换球权清除冲刺和冷却，蓄力、在途球、五点定投均不能冲刺', () => {
  const c = newCourt(false)
  c.seconds = 0.08
  assert.ok(tryDash(c, 0, idle))
  advanceCourt(c, 0.1, false)
  assert.equal(c.turn, 1)
  assert.equal(c.players[0].dashLeft, 0)
  assert.equal(c.players[0].dashCooldown, 0)
  assert.ok(canDash(c, 1) && !canDash(c, 0))
  chargeShot(c, 1)
  assert.ok(!tryDash(c, 1, idle))
  releaseShot(c, 1, sweetSpot, false)
  assert.ok(!tryDash(c, 1, idle))
  assert.ok(!tryDash(newCourt(true, 'spots'), 0, idle))
})

function startMatch(name: string) {
  const a = name + '-a@example.test'
  const b = name + '-b@example.test'
  const invite = inviteBasketball(a, b)
  assert.ok(invite.ok)
  const { id } = invite.match
  assert.ok(basketballDecision(b, id, 'accept').ok)
  return { a, b, id }
}

test('服务器只允许持球人发起突破，双方看到相同位置和冷却', (t) => {
  let now = 150_000
  t.mock.method(Date, 'now', () => now)
  const { a, b, id } = startMatch('dash')
  now += 1500
  basketballTick(b, id, idle, 'dash')
  assert.equal(currentBasketball(a)?.court.players[1].dashLeft, 0)
  basketballTick(a, id, { x: 1, z: 0 }, 'dash')
  now += 100
  basketballTick(a, id, idle, 'press')
  assert.equal(currentBasketball(b)?.court.players[0].charging, false)
  now += 140
  const attacker = currentBasketball(b)!.court.players[0]
  assert.ok(Math.abs(attacker.x - (0.2 + DASH_DISTANCE)) < 1e-6)
  assert.ok(attacker.dashCooldown > 2)
  basketballTick(a, id, idle, 'dash')
  assert.equal(currentBasketball(b)?.court.players[0].dashLeft, 0)
})

test('对手能立即读到启停和反向，过期方向不会残留或进入大厅快照', (t) => {
  let now = 180_000
  t.mock.method(Date, 'now', () => now)
  const { a, b, id } = startMatch('direction')
  now += 1500
  const read = () => {
    const result = basketballTick(b, id, idle)
    assert.ok(result.ok)
    return result.match.opponentMotion
  }
  for (const x of [1, -1, 0, 0.5]) {
    now += 85
    const motion = { x, z: 0 }
    basketballTick(a, id, motion)
    assert.deepEqual(read(), motion)
    assert.equal(currentBasketball(b)?.opponentMotion, undefined)
  }
  now += 560
  assert.deepEqual(read(), idle)
  assert.equal(basketballTick('unknown', id, idle).ok, false)
})

test('开场倒计时不消耗球权；服务器只补偿有限的按键延迟', (t) => {
  let now = 200_000
  t.mock.method(Date, 'now', () => now)
  const { a, b, id } = startMatch('jitter')
  now += 200
  basketballTick(a, id, idle, 'press')
  now += 1300
  assert.equal(currentBasketball(b)?.court.seconds, POSSESSION_SECONDS)
  basketballTick(a, id, idle, 'release', sweetSpot)
  assert.equal(currentBasketball(b)?.court.ball, null)
  basketballTick(a, id, idle, 'press')
  now += sweetSpot + 180
  basketballTick(a, id, idle, 'release', sweetSpot)
  assert.equal(currentBasketball(b)?.court.shot, 'green')
  now += 2200
  basketballTick(a, id, idle, 'press')
  now += 20
  basketballTick(a, id, idle, 'release', sweetSpot)
  assert.equal(currentBasketball(a)?.court.shot, 'early')
  now += 2200
  assert.deepEqual(currentBasketball(a)?.court.scores, [2, 0])
})

test('两端通过请求移动、封盖、同步比分与交换球权', (t) => {
  let now = 300_000
  t.mock.method(Date, 'now', () => now)
  const { a, b, id } = startMatch('block')
  now += 1500
  basketballTick(a, id, idle, 'press')
  basketballTick(b, id, { x: 1, z: 1 })
  now += 330
  basketballTick(b, id, { x: 0, z: 1 })
  now += 185
  basketballTick(b, id, idle, 'block')
  now += sweetSpot - 515
  basketballTick(a, id, idle, 'release')
  now += 250
  assert.equal(currentBasketball(a)?.court.result, 'blocked')
  now += 1000
  assert.equal(currentBasketball(b)?.court.turn, 1)
  assert.deepEqual(currentBasketball(a)?.court.scores, [0, 0])
})

test('整场到时后仅结算已离手的球，持球与超时均不续局', (t) => {
  let now = 400_000
  t.mock.method(Date, 'now', () => now)
  const { a, b, id } = startMatch('buzzer')
  now += 1500
  for (let second = 0; second < 179; second++) {
    now += 1000
    basketballTick(a, id, idle)
    basketballTick(b, id, idle)
  }
  const side = currentBasketball(a)!.court.turn
  const player = side === 0 ? a : b
  basketballTick(player, id, idle, 'press')
  now += sweetSpot
  basketballTick(player, id, idle, 'release')
  now += 400
  assert.ok(currentBasketball(b)?.court.ball)
  now += 2000
  const end = currentBasketball(a)
  assert.equal(end?.status, 'done')
  assert.equal(end?.court.scores[side], 2)
  assert.equal(end?.court.winner, side)
})

test('单挑到 20 分仍继续，超过 21 分按实际得分结算', () => {
  for (const [start, final, finished] of [[9, 11, false], [18, 20, false], [19, 21, true], [20, 22, true]] as const) {
    const c = newCourt(false)
    c.scores[0] = start
    assert.ok(chargeShot(c, 0))
    releaseShot(c, 0, sweetSpot, false)
    settle(c, false)
    assert.equal(c.scores[0], final)
    assert.equal(c.finished, finished)
    assert.equal(c.winner, finished ? 0 : null)
  }
})
