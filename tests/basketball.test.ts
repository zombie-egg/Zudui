import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import {
  advanceCourt, chargeShot, moveOnCourt, newCourt, releaseShot, SHOT_CENTER, SHOT_MS, timingWindow,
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

test('压哨球仍结算，1v1 交替球权并达到比分后结束', () => {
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
  assert.deepEqual(duel.scores, [1, 0])
  assert.equal(duel.turn, 1)
  duel.scores[1] = 6
  chargeShot(duel, 1)
  releaseShot(duel, 1, sweetSpot, false)
  settle(duel, false)
  assert.equal(duel.finished, true)
  assert.equal(duel.winner, 1)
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
  assert.deepEqual(currentBasketball(b)?.court.scores, [1, 0])
  assert.equal(currentBasketball(b)?.court.turn, 1)
  assert.ok(basketballDecision(b, id, 'leave').ok)
  assert.equal(currentBasketball(a)?.court.winner, 0)
  assert.equal(currentBasketball(a)?.reason, 'left')
})
