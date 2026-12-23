import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import {
  advanceCourt, canBlock, canIntercept, canQueueShot, chargeShot, FALL_TIME, finishFor, HOOP,
  moveDuration, moveOnCourt, newCourt, PLAY_STYLES, releaseShot, rollTarget, shotCenter, shotTime,
  timingWindow, tryBlock, tryDash, tryIntercept, tryTaunt, type PlayStyle,
} from '../lib/basketball'

function pair(attack: PlayStyle, defense: PlayStyle, range = 0.85) {
  const c = newCourt(false)
  Object.assign(c.players[0], { style: attack, x: 0, z: 0, dir: Math.PI })
  Object.assign(c.players[1], { style: defense, x: 0, z: -range })
  return c
}

test('贴防时直推不会原地跑，斜推沿防守人身侧过人且不会重叠', () => {
  for (const fps of [30, 60, 120]) {
    const c = pair('handle', 'power', 0.65)
    const [p, d] = c.players
    moveOnCourt(c, 0, { x: 0, z: -1 }, 1 / fps, false)
    assert.equal(p.moving, false)
    for (let i = 0; i < fps; i++) {
      moveOnCourt(c, 0, { x: 1, z: -1 }, 1 / fps, false)
      assert.ok(Math.hypot(p.x - d.x, p.z - d.z) >= 0.65 - 1e-6)
    }
    assert.ok(p.x > 1 && p.z < -0.7)
  }
})

test('开场防守全员可冲上前封盖库里快投，起跳有惯性但不会穿人', () => {
  for (const style of PLAY_STYLES) for (const fps of [30, 60, 120]) {
    const c = newCourt(false)
    const [a, d] = c.players
    a.style = 'sniper'
    d.style = style
    const gap = () => Math.hypot(a.x - d.x, a.z - d.z)
    assert.ok(chargeShot(c, 0))
    const initial = gap()
    const count = Math.round(fps * 0.35)
    for (let i = 0; i < count; i++) {
      moveOnCourt(c, 1, { x: 1, z: 2.8 }, 1 / fps, false)
      advanceCourt(c, 1 / fps, false)
    }
    assert.ok(initial - gap() > 1.6, style)
    assert.ok(tryBlock(c, 1))
    const takeoff = gap()
    const release = shotTime(a) * shotCenter(c, 0)
    advanceCourt(c, release / 1000 - count / fps, false)
    assert.ok(gap() < takeoff && gap() >= 0.65 - 1e-6, style)
    releaseShot(c, 0, release, false)
    advanceCourt(c, 0.2, false)
    assert.equal(c.result, 'blocked', style + fps)
  }
})

test('弱网一次补算 200ms 不会让扑防提前到位或改变封盖结果', () => {
  for (const initial of [2, 2.18]) for (const frames of [1, 6, 12, 36]) {
    const c = pair('handle', 'handle', initial)
    assert.ok(chargeShot(c, 0))
    moveOnCourt(c, 1, { x: 0, z: 1 }, 0.1, false)
    assert.ok(tryBlock(c, 1))
    releaseShot(c, 0, 693, false)
    for (let i = 0; i < frames; i++) advanceCourt(c, 0.2 / frames, false)
    assert.equal(c.result === 'blocked', initial === 2, `${initial}m / ${frames}`)
  }
})

test('姚明最高点能触及略高于原上限的球，三米以上仍救不到', () => {
  for (const y of [2.94, 3.01]) {
    const c = pair('handle', 'guard', 1)
    assert.ok(tryBlock(c, 1))
    advanceCourt(c, 0.30, false)
    c.ball = { x: 0, z: -0.95, y, vx: 0, vy: 0.1, vz: -0.5, age: 0.1, made: false }
    advanceCourt(c, 0.01, false)
    assert.equal(c.result === 'blocked', y === 2.94)
  }
})

test('原地跳不自动吸附，出手后仅短暂保留封盖输入', () => {
  for (const delay of [0.025, 0.085]) {
    const c = pair('sniper', 'handle', 0.85)
    assert.ok(chargeShot(c, 0))
    releaseShot(c, 0, 542, false)
    advanceCourt(c, delay, false)
    assert.equal(tryBlock(c, 1), delay === 0.025)
    advanceCourt(c, 0.3, false)
    assert.equal(c.players[1].z, -0.85)
    assert.equal(c.result === 'blocked', delay === 0.025)
  }
})

test('防守人抵住边线无法横移时，推杆不会积累虚假惯性被晃倒', () => {
  const c = pair('handle', 'power', 1.2)
  c.players[0].x = c.players[1].x = -3.65
  for (let i = 0; i < 12; i++) moveOnCourt(c, 1, { x: -1, z: 0 }, 1 / 60, false)
  assert.equal(c.players[1].slide, 0)
  assert.equal(c.players[1].moving, false)
  assert.ok(tryDash(c, 0, { x: 1, z: 0 }, 'cross'))
  assert.ok(!c.players[1].fall)
})

test('36 种对位近身都能断球，只有科比和特定对位有额外范围与速度', () => {
  for (const a of PLAY_STYLES) for (const d of PLAY_STYLES) {
    const c = pair(a, d)
    const rival = a === 'kobe' && d === 'young'
    assert.ok(canIntercept(pair(a, d, 0.99), 1))
    assert.equal(canIntercept(pair(a, d, 1.02), 1), d === 'kobe' || rival)
    assert.equal(canIntercept(pair(a, d, 1.16), 1), d === 'kobe' || rival)
    assert.equal(canIntercept(pair(a, d, 1.3), 1), rival)
    assert.ok(tryIntercept(c, 1))
    assert.equal(c.players[1].interceptLeft, rival ? 0.30 : d === 'kobe' ? 0.32 : 0.40)
    assert.ok(!tryIntercept(c, 0))
  }
})

test('科比和姚明可从背后近身抄截，保持收球和换手保护', () => {
  for (const style of PLAY_STYLES) {
    const c = pair('handle', style, -0.84)
    const rear = style === 'guard' || style === 'kobe'
    assert.equal(canIntercept(c, 1), rear)
    if (!rear) continue
    c.players[1].z = 0.99
    assert.ok(!canIntercept(c, 1))
    c.players[1].z = 0.84
    assert.ok(chargeShot(c, 0))
    assert.ok(!canIntercept(c, 1))
    const protectedCut = pair('handle', style, -0.7)
    assert.ok(tryDash(protectedCut, 0, { x: 1, z: 0 }, 'behind'))
    assert.ok(!tryIntercept(protectedCut, 1))
    assert.ok(tryIntercept(pair('handle', style, -0.7), 1))
  }
})

test('嘲讽期间无法持球移动或投篮，能从身后断球并中断动作', () => {
  for (const a of PLAY_STYLES) {
    const c = pair(a, 'power', -1)
    assert.ok(!canIntercept(c, 1) && tryTaunt(c, 0))
    moveOnCourt(c, 0, { x: 1, z: 0 }, 0.1, false)
    assert.equal(c.players[0].x, 0)
    assert.ok(!chargeShot(c, 0) && !tryTaunt(c, 0) && tryIntercept(c, 1))
    assert.equal(c.turn, 1)
    assert.ok(!c.players[0].taunt)
  }
})

test('三招主动逆向晃倒，站定或跟对不倒，恢复后可防守并衔接出手', () => {
  for (const move of ['between', 'cross', 'behind'] as const) for (const x of [-1, 0, 1]) {
    const c = pair('handle', 'power', 1.25)
    for (let i = 0; i < 10; i++) moveOnCourt(c, 1, { x, z: 0 }, 0.02, false)
    assert.ok(tryDash(c, 0, { x: 1, z: 0 }, move))
    assert.equal(!!c.players[1].fall, x === -1)
    if (x === -1) {
      assert.equal(c.players[1].fall, 0.85)
      assert.ok(!canBlock(c, 1) && !canIntercept(c, 1))
    }
    advanceCourt(c, c.players[0].dashLeft - 0.10, false)
    assert.ok(canQueueShot(c, 0))
    advanceCourt(c, 0.10, false)
    assert.ok(chargeShot(c, 0))
    assert.equal(c.players[0].jumper, move === 'behind' ? 'fade' : 'pullup')
    advanceCourt(c, FALL_TIME, false)
    assert.ok(canBlock(c, 1))
  }
})

test('科比绿区五档整体更早更宽，出手仍不快于同等状态库里', () => {
  const samples = Array.from({ length: 100 }, (_, n) => rollTarget(n / 100))
  assert.deepEqual([0.51, 0.55, 0.59, 0.63, 0.67].map(t => samples.filter(x => x === t).length), [8, 22, 40, 22, 8])
  for (const special of [false, true]) {
    const c = pair('kobe', 'sniper', 3)
    const [kobe, curry] = c.players
    kobe.special = curry.special = special
    assert.ok(shotTime(kobe) < (special ? 990 : 1100) && shotTime(kobe) > shotTime(curry))
    assert.ok(timingWindow(c, 0, false) > (special ? 0.18 : 0.15))
  }
  for (const target of new Set(samples)) {
    const c = pair('kobe', 'power', 3)
    c.target = target
    c.players[0].z = 1.5
    assert.ok(chargeShot(c, 0))
    assert.equal(c.players[0].jumper, 'fade')
    assert.equal(shotCenter(c, 0), target)
    releaseShot(c, 0, shotCenter(c, 0) * shotTime(c.players[0]), false)
    assert.equal(c.shot, 'green')
    assert.equal(c.points, 3)
  }
})

test('库里快速出手、欧文快速变向、詹姆斯迎防突破有距离限制', () => {
  const [a, b] = pair('sniper', 'handle').players
  assert.ok(shotTime(a) < shotTime(b))
  assert.ok(moveDuration('cross', b) < moveDuration('cross', a))
  for (const [range, kind] of [[2.8, 'tomahawk'], [3.1, 'reach'], [3.3, null]] as const) {
    const c = pair('power', 'guard')
    // 起步时留出 0.15 米，碰撞停下后才到达待测距离。
    c.players[0].z = HOOP.z + range + 0.15
    c.players[1].z = c.players[0].z - 0.8
    assert.equal(finishFor(c, 0), null)
    assert.ok(tryDash(c, 0, { x: 0, z: -1 }))
    advanceCourt(c, 0.24, false)
    assert.equal(finishFor(c, 0), kind)
  }
})
