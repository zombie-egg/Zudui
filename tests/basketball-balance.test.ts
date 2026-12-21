import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import {
  advanceCourt, canBlock, canIntercept, canQueueShot, chargeShot, FALL_TIME, finishFor, HOOP,
  moveDuration, moveOnCourt, newCourt, PLAY_STYLES, releaseShot, rollTarget, shotCenter, shotTime,
  tryDash, tryIntercept, tryTaunt, type PlayStyle,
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
    assert.equal(canIntercept(pair(a, d, 1.02), 1), d === 'kobe' || rival)
    assert.equal(canIntercept(pair(a, d, 1.3), 1), rival)
    assert.ok(tryIntercept(c, 1))
    assert.equal(c.players[1].interceptLeft, rival ? 0.30 : d === 'kobe' ? 0.32 : 0.40)
    assert.ok(!tryIntercept(c, 0))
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
    if (x === -1) assert.ok(!canBlock(c, 1) && !canIntercept(c, 1))
    advanceCourt(c, c.players[0].dashLeft - 0.10, false)
    assert.ok(canQueueShot(c, 0))
    advanceCourt(c, 0.10, false)
    assert.ok(chargeShot(c, 0))
    assert.equal(c.players[0].jumper, move === 'behind' ? 'fade' : 'pullup')
    advanceCourt(c, FALL_TIME, false)
    assert.ok(canBlock(c, 1))
  }
})

test('科比远投随机绿区五档与实际判定一致', () => {
  const samples = Array.from({ length: 100 }, (_, n) => rollTarget(n / 100))
  assert.deepEqual([0.55, 0.59, 0.63, 0.67, 0.71].map(t => samples.filter(x => x === t).length), [8, 22, 40, 22, 8])
  for (const target of new Set(samples)) {
    const c = pair('kobe', 'power', 3)
    c.target = target
    c.players[0].z = 1.5
    assert.ok(chargeShot(c, 0))
    assert.equal(c.players[0].jumper, 'fade')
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
