import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { PLAY_STYLES, advanceCourt, newCourt, shotCenter, shotTime, tryDunk, type PlayStyle } from '../lib/basketball'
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

test('第二招因抖动略早到达时，服务端仍等冷却结束再执行，且只执行一次', t => {
  let now = 410_000
  t.mock.method(Date, 'now', () => now)
  const { a, b, id } = open('early-combo', 'kobe', 'guard')
  now += 1500
  basketballTick(a, id, idle, 'cross')
  now += 365
  basketballTick(a, id, idle, 'between')
  now += 60
  assert.equal(currentBasketball(b)!.court.players[0].move, 'cross')
  now += 30
  const p = currentBasketball(b)!.court.players[0]
  assert.equal(p.move, 'between')
  assert.equal(p.chain, 2)
  now += 400
  assert.equal(currentBasketball(b)!.court.players[0].chain, 2)
})

test('联机方向信号超时后停步，横移惯性随之衰减', t => {
  let now = 430_000
  t.mock.method(Date, 'now', () => now)
  const { a, b, id } = open('stale-inertia')
  now += 1500
  basketballTick(b, id, { x: 1, z: 0 })
  now += 450
  assert.ok((currentBasketball(a)!.court.players[1].slide ?? 0) > 0.8)
  now += 700
  const d = currentBasketball(a)!.court.players[1]
  assert.equal(d.moving, false)
  assert.ok(Math.abs(d.slide ?? 0) < 0.01)
})

test('联机突破末段提前到达的扣篮指令在收球时判定，距离不够也不替换成蓄力', t => {
  let now = 440_000
  t.mock.method(Date, 'now', () => now)
  for (const near of [true, false]) {
    const { a, b, id } = open('early-finish-' + near, 'power', 'guard')
    now += 1500
    const forward = { x: 0, z: -1 }
    if (near) {
      basketballTick(a, id, forward)
      now += 450
    }
    basketballTick(a, id, forward, 'dash')
    now += 130
    basketballTick(a, id, idle, 'dunk')
    assert.equal(currentBasketball(b)!.court.ball, null)
    now += 150
    const c = currentBasketball(b)!.court
    assert.equal(c.ball?.finish, near ? 'power' : undefined)
    assert.equal(c.attempts, near ? 1 : 0)
    assert.equal(c.players[0].charging, false)
  }
})

test('联机重复松手或取消不会打断已经出手的后仰动作', t => {
  let now = 460_000
  t.mock.method(Date, 'now', () => now)
  const { a, b, id } = open('duplicate-release', 'kobe')
  now += 1500
  basketballTick(a, id, idle, 'press')
  now += 500
  basketballTick(a, id, idle, 'release')
  for (const input of ['release', 'cancel'] as const) {
    now += 40
    basketballTick(a, id, idle, input)
    const c = currentBasketball(b)!.court
    assert.equal(c.players[0].jumper, 'fade')
    assert.equal(c.attempts, 1)
  }
})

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
  assert.deepEqual(currentBasketball(b)?.court.scores, [2, 0])
  now += 1300
  const end = currentBasketball(a)!.court
  assert.equal(end.turn, 0)
  assert.equal(end.attempts, 1)
  assert.deepEqual(end.scores, [2, 0])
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
      assert.deepEqual(c.scores, [delay === 130 ? 0 : 2, 0])
    }
  }
})

test('六名球星都可以在开场有准备地冲上前封盖库里，双方同步封盖结果', t => {
  let now = 570_000
  t.mock.method(Date, 'now', () => now)
  for (const style of PLAY_STYLES) {
    const { a, b, id } = open('closeout-' + style, 'sniper', style)
    now += 1500
    basketballTick(a, id, idle, 'press')
    basketballTick(b, id, { x: 0.36, z: 1 })
    now += 350
    basketballTick(b, id, idle, 'block')
    now += 192
    basketballTick(a, id, idle, 'release', 542)
    now += 210
    for (const me of [a, b]) {
      const c = currentBasketball(me)!.court
      assert.equal(c.result, 'blocked', style)
      assert.equal(c.attempts, 1)
      assert.deepEqual(c.scores, [0, 0])
    }
  }
})

test('同一联机指令由服务器按球风和站位选择动作，双方共享球路和比分', t => {
  let now = 580_000
  t.mock.method(Date, 'now', () => now)
  for (const [style, steps, kind] of [
    ['sniper', 4, 'floater'], ['sniper', 5, 'scoop'], ['handle', 4, 'clutch'],
    ['guard', 4, 'reach'], ['guard', 5, 'tomahawk'], ['power', 4, 'power'], ['young', 5, 'scoop'],
    ['kobe', 4, 'scoop'],
  ] as const) {
    const { a, b, id } = open('finish-' + style + '-' + kind, style)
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
      assert.equal(c.turn, 0)
      assert.equal(c.attempts, 1)
      assert.deepEqual(c.scores, [2, 0])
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
    assert.equal(c.turn, 1)
    assert.deepEqual(c.scores, [0, 2])
  }
  assert.deepEqual(moves, new Set(['cross', 'between', 'behind']))
})

test('陪练有反应时间，站住篮下可以封盖各类篮下终结，落后身位则追不上', () => {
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
      assert.equal(c.scores[0], ready ? 0 : 2)
    }
  }
})

test('在线抢断与反抢只按服务器结果换球权，重复包、松手和旧移动方向不污染新回合', t => {
  let now = 610_000
  t.mock.method(Date, 'now', () => now)
  const { a, b, id } = open('rivals', 'kobe', 'young')
  now += 1500
  const court = (me: string) => currentBasketball(me)!.court
  basketballTick(a, id, idle, 'press')
  basketballTick(b, id, { x: 0.35, z: 1 }, 'intercept')
  assert.equal(court(a).turn, 0)
  assert.equal(court(b).players[0].jumper, 'fade')
  now += 480
  basketballTick(b, id, { x: 1, z: 0 }, 'intercept')
  basketballTick(a, id, idle, 'release', 480)
  basketballTick(b, id, idle, 'intercept')
  basketballTick(a, id, idle, 'intercept')
  for (const me of [a, b]) {
    assert.equal(court(me).turn, 1)
    assert.equal(court(me).attempts, 0)
    assert.equal(court(me).interception?.kind, 'steal')
    assert.equal(court(me).interception?.seq, 1)
    assert.equal(court(me).players[0].charging, false)
  }
  now += 1400
  basketballTick(a, id, idle, 'intercept')
  assert.equal(court(b).turn, 1)
  now += 300 // 护球结束，科比从原位置贴身反抢
  basketballTick(a, id, idle, 'intercept')
  basketballTick(a, id, idle, 'release', 700)
  assert.equal(court(b).turn, 0)
  assert.equal(court(b).interception?.kind, 'elbow')
  assert.equal(court(b).interception?.seq, 2)
  assert.equal(court(b).ball, null)
  now += 410
  basketballTick(a, id, idle, 'press')
  const held = Math.round(shotCenter(court(a), 0) * shotTime(court(a).players[0]))
  now += held
  basketballTick(a, id, idle, 'release', held)
  now += 2000
  for (const me of [a, b]) {
    assert.deepEqual(court(me).scores, [2, 0])
    assert.equal(court(me).attempts, 1)
    assert.equal(court(me).turn, 0)
    assert.equal(court(me).interception?.left, 0)
  }
})

test('陪练贴身后使用合法技能并完成反击，尼克杨对其他角色也能抢断', () => {
  for (const [home, away, skill] of [
    ['power', 'kobe', 'elbow'], ['kobe', 'young', 'steal'], ['power', 'young', 'steal'],
  ] as const) {
    const c = newCourt(false)
    c.players[0].style = home
    c.players[1].style = away
    const bot = createBot('pro', () => 0)
    let special = false
    for (let i = 0; i < 480 && !c.ball; i++) {
      bot(c, 1 / 60)
      if (i < 15) assert.equal(c.interception, undefined)
      if (c.turn === 1 && (c.players[1].jumper === 'fade' || c.players[1].move === 'cross')) special = true
      advanceCourt(c, 1 / 60, false)
    }
    assert.equal(c.interception?.kind ?? null, skill)
    assert.equal(c.turn, skill ? 1 : 0)
    assert.equal(c.attempts, skill ? 1 : 0)
    assert.equal(special, !!skill)
  }
})

test('联机双方看到同一嘲讽，持球人不能边跳边投', t => {
  let now = 800000
  t.mock.method(Date, 'now', () => now)
  const { a, b, id } = open('dance', 'sniper', 'guard')
  now += 1800
  basketballTick(b, id, idle, 'taunt')
  basketballTick(a, id, idle, 'taunt')
  basketballTick(a, id, idle, 'press')
  const c = currentBasketball(b)!.court
  assert.ok(c.players[0].taunt && !c.players[1].taunt && !c.players[0].charging)
  now += 1500
  assert.ok(!currentBasketball(a)!.court.players[0].taunt)
})

test('服务端接住变向末段预按，松手取消不会自动投篮', t => {
  let now = 900000
  t.mock.method(Date, 'now', () => now)
  for (const cancel of [true, false]) {
    const { a, b, id } = open('buffer' + cancel, 'handle', 'guard')
    now += 1800
    basketballTick(a, id, { x: 1, z: 0 }, 'cross')
    now += 200
    basketballTick(a, id, idle, 'press')
    assert.ok(!currentBasketball(b)!.court.players[0].charging)
    if (cancel) basketballTick(a, id, idle, 'cancel')
    now += 120
    assert.equal(currentBasketball(b)!.court.players[0].charging, !cancel)
  }
})
