import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { advanceCourt, chargeShot, newCourt, releaseShot, SHOT_CENTER, SHOT_MS } from '../lib/basketball'
import { createBot } from '../lib/basketball-bot'

const step = 1 / 60

test('陪练只操纵对方，不改时钟、玩家或单人场次', () => {
  const c = newCourt(false)
  const bot = createBot('pro', () => 0)
  const human = { ...c.players[0] }
  const before = { ...c.players[1] }
  bot(c, 0.10)
  assert.deepEqual(c.players[1], before)
  bot(c, 0.06)
  assert.notEqual(c.players[1].x, before.x)
  assert.deepEqual(c.players[0], human)
  assert.equal(c.seconds, newCourt(false).seconds)
  const practice = newCourt(true)
  const initial = structuredClone(practice)
  bot(practice, 1)
  assert.deepEqual(practice, initial)
})

test('跟防需先看到蓄力，抢在出手前起跳才可封盖', () => {
  const c = newCourt(false)
  const bot = createBot('pro', () => 0)
  const tick = (frames: number) => {
    for (let i = 0; i < frames; i++) {
      bot(c, step)
      advanceCourt(c, step, false)
    }
  }
  c.players[1].interceptCooldown = 2 // 单独覆盖封盖决策
  tick(60)
  assert.equal(c.players[1].cooldown, 0)
  chargeShot(c, 0)
  tick(12)
  assert.equal(c.players[1].blockLeft, 0)
  tick(30)
  assert.ok(c.players[1].blockLeft > 0)
  releaseShot(c, 0, SHOT_CENTER * SHOT_MS, false)
  tick(10)
  assert.equal(c.result, 'blocked')
  assert.deepEqual(c.scores, [0, 0])
})

test('电脑对战贴防时使用突破并在攻时结束前出手', () => {
  const c = newCourt(false)
  const bot = createBot('pro', () => 0)
  advanceCourt(c, c.seconds, false)
  Object.assign(c.players[0], { x: 0.2, z: -0.65 })
  let dashed = false
  for (let i = 0; i < 300 && !c.ball; i++) {
    bot(c, step)
    if (c.players[1].dashLeft > 0) dashed = true
    advanceCourt(c, step, false)
  }
  assert.ok(dashed)
  assert.equal(c.attempts, 1)
  assert.ok(c.ball)
  assert.equal(c.turn, 1)
})

test('科比陪练突破入内时也可以上篮或拉杆', () => {
  const c = newCourt(false)
  c.players[1].style = 'kobe'
  advanceCourt(c, c.seconds, false)
  const sequence = [0.9, 0.8, 0.3, 0.6, 0.4]
  const bot = createBot('pro', () => sequence.shift() ?? 0.5)
  for (let i = 0; i < 300 && !c.ball; i++) {
    bot(c, step)
    advanceCourt(c, step, false)
  }
  assert.ok(c.ball?.finish === 'scoop' || c.ball?.finish === 'reverse')
  assert.equal(c.attempts, 1)
})

test('相同随机种子下打法可复现，两档陪练均能近投、远投，也可能投失', () => {
  function simulate(level: 'rookie' | 'pro') {
    let seed = 905
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32)
    const bot = createBot(level, random)
    const shots = []
    for (let n = 0; n < 40; n++) {
      const c = newCourt(false)
      advanceCourt(c, c.seconds, false)
      for (let i = 0; i < 720 && (!c.attempts || c.ball); i++) {
        bot(c, step)
        advanceCourt(c, step, false)
      }
      assert.equal(c.turn, c.scores[1] ? 1 : 0)
      assert.equal(c.attempts, 1)
      shots.push(c.scores[1])
    }
    return shots
  }
  const novice = simulate('rookie')
  const expert = simulate('pro')
  assert.deepEqual(expert, simulate('pro'))
  for (const shots of [novice, expert]) assert.deepEqual(new Set(shots), new Set([0, 2, 3]))
  assert.ok(expert.filter(Boolean).length > novice.filter(Boolean).length)
})
