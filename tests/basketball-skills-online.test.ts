import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { PLAY_STYLES, advanceCourt, newCourt, tryDunk, type PlayStyle } from '../lib/basketball'
import { createBot } from '../lib/basketball-bot'
import { basketballDecision, basketballTick, currentBasketball, inviteBasketball } from '../lib/server/basketball'

const idle = { x: 0, z: 0 }

function open(name: string, home?: PlayStyle, away?: PlayStyle) {
  const a = name + '-a@example.test'
  const b = name + '-b@example.test'
  const invitation = inviteBasketball(a, b, home)
  assert.ok(invitation.ok)
  const { id } = invitation.match
  assert.ok(basketballDecision(b, id, 'accept', away).ok)
  return { a, b, id }
}

test('双方独立选人，开打后锁定球风，交换球权后保留；旧端可以不选', t => {
  let now = 500_000
  t.mock.method(Date, 'now', () => now)
  const { a, b, id } = open('styles', 'sniper', 'guard')
  assert.equal(basketballDecision(b, id, 'accept', 'power').ok, false)
  const styles = (me: string) => currentBasketball(me)?.court.players.map(p => p.style)
  assert.deepEqual(styles(a), ['sniper', 'guard'])
  now += 13_600
  assert.equal(currentBasketball(b)?.court.turn, 1)
  assert.deepEqual(styles(b), ['sniper', 'guard'])
  const old = open('legacy')
  assert.deepEqual(styles(old.a), ['handle', 'handle'])
})

test('仅持球人可以用变向、胯下、背后，另一端同步动作和位移', t => {
  let now = 520_000
  t.mock.method(Date, 'now', () => now)
  for (const move of ['cross', 'between', 'behind'] as const) {
    const { a, b, id } = open(move)
    now += 1500
    basketballTick(b, id, idle, move)
    assert.equal(currentBasketball(a)?.court.players[1].dashLeft, 0)
    basketballTick(a, id, idle, move)
    const court = currentBasketball(b)!.court
    assert.equal(court.players[0].move, move)
    assert.ok(court.players[0].dashLeft > 0)
    const old = { ...court.players[0] }
    now += 650
    const next = currentBasketball(b)!.court.players[0]
    assert.ok(Math.hypot(next.x - old.x, next.z - old.z) > 0.5)
    assert.deepEqual(next, currentBasketball(a)?.court.players[0])
  }
})

test('扣篮距离由服务端判定，进框才计分，重复按键不重复结算', t => {
  let now = 540_000
  t.mock.method(Date, 'now', () => now)
  const { a, b, id } = open('dunk', 'power')
  now += 1500
  basketballTick(a, id, idle, 'dunk')
  assert.equal(currentBasketball(b)?.court.attempts, 0)
  for (let n = 0; n < 4; n++) {
    basketballTick(a, id, { x: 0, z: -1 })
    now += 270
  }
  basketballTick(b, id, idle, 'dunk')
  assert.equal(currentBasketball(a)?.court.ball, null)
  basketballTick(a, id, idle, 'dunk')
  assert.equal(currentBasketball(b)?.court.ball?.dunk, true)
  assert.deepEqual(currentBasketball(b)?.court.scores, [0, 0])
  now += 150
  basketballTick(a, id, idle, 'dunk')
  now += 650
  assert.deepEqual(currentBasketball(b)?.court.scores, [1, 0])
  now += 1300
  const end = currentBasketball(a)!.court
  assert.equal(end.turn, 1)
  assert.equal(end.attempts, 1)
  assert.deepEqual(end.scores, [1, 0])
})

test('联机卡位后，守方对起跳的反应时机决定封扣结果', t => {
  let now = 560_000
  t.mock.method(Date, 'now', () => now)
  for (const delay of [130, 270]) {
    const { a, b, id } = open('contest-' + delay, 'power', 'guard')
    now += 1500
    for (let n = 0; n < 4; n++) {
      basketballTick(a, id, { x: 0, z: -1 })
      basketballTick(b, id, n < 2 ? { x: 0.5, z: -1 } : idle)
      now += 270
    }
    basketballTick(a, id, idle, 'dunk')
    now += delay
    basketballTick(b, id, idle, 'block')
    now += 500
    for (const me of [a, b]) {
      const c = currentBasketball(me)!.court
      assert.equal(c.result, delay === 130 ? 'blocked' : 'made')
      assert.deepEqual(c.scores, [delay === 130 ? 0 : 1, 0])
    }
  }
})

test('同一联机指令由服务器按球风和站位选择动作，双方共享球路和比分', t => {
  let now = 580_000
  t.mock.method(Date, 'now', () => now)
  for (const [style, steps, kind] of [
    ['sniper', 4, 'floater'], ['sniper', 5, 'scoop'], ['handle', 4, 'clutch'],
    ['guard', 4, 'reach'], ['guard', 5, 'tomahawk'], ['power', 4, 'power'],
  ] as const) {
    const { a, b, id } = open('finish-' + kind, style)
    now += 1500
    for (let n = 0; n < steps; n++) {
      assert.ok(basketballTick(a, id, { x: 0, z: -1 }).ok)
      now += 270
    }
    assert.ok(basketballTick(a, id, idle, 'press').ok)
    now += 280
    const flight = { ...currentBasketball(a)?.court.ball }
    assert.equal(flight.finish, kind)
    assert.equal(flight.made, false)
    assert.deepEqual(currentBasketball(b)?.court.ball, flight)
    assert.ok(basketballTick(a, id, idle, 'release', 280).ok)
    assert.ok(basketballTick(a, id, idle, 'dunk').ok)
    now += 1800
    for (const user of [a, b]) {
      const c = currentBasketball(user)!.court
      assert.equal(c.turn, 1)
      assert.equal(c.attempts, 1)
      assert.deepEqual(c.scores, [1, 0])
    }
  }
})

test('精英陪练运球过人后能冲筐扣篮，出手和计分沿用对局规则', () => {
  const moves = new Set<string>()
  for (const roll of [0.2, 0.5, 0.9]) {
    const c = newCourt(false)
    c.players[1].style = 'power'
    advanceCourt(c, c.seconds, false)
    const sequence = [0.9, 0.8, 0.3, 0.6, roll]
    const bot = createBot('pro', () => sequence.shift() ?? 0.5)
    for (let i = 0; i < 300 && !c.ball; i++) {
      bot(c, 1 / 60)
      if (c.players[1].dashLeft) moves.add(c.players[1].move)
      advanceCourt(c, 1 / 60, false)
    }
    assert.ok(c.ball?.dunk)
    assert.deepEqual(c.scores, [0, 0])
    advanceCourt(c, 2.1, false)
    assert.equal(c.turn, 0)
    assert.deepEqual(c.scores, [0, 1])
  }
  assert.deepEqual(moves, new Set(['cross', 'between', 'behind']))
})

test('陪练有反应时间，站住篮下可以封盖四种球风的终结，落后身位则追不上', () => {
  for (const style of PLAY_STYLES) {
    for (const [level, ready] of [['rookie', true], ['pro', true], ['pro', false]] as const) {
      const c = newCourt(false)
      const bot = createBot(level, () => 0)
      Object.assign(c.players[0], { x: 0, z: -3.8, style })
      Object.assign(c.players[1], { x: 0, z: ready ? -4.65 : -2.3 })
      assert.ok(tryDunk(c, 0))
      for (let i = 0; i < 90; i++) {
        bot(c, 1 / 60)
        if (i < 7) assert.equal(c.players[1].blockLeft, 0)
        advanceCourt(c, 1 / 60, false)
      }
      assert.equal(c.result, ready ? 'blocked' : 'made')
      assert.equal(c.scores[0], ready ? 0 : 1)
    }
  }
})
