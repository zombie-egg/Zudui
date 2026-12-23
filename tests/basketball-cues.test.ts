import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { CourtCues } from '../components/hall/basketball-cues'
import { advanceCourt, chargeShot, newCourt, releaseShot, shotCenter, shotTime, SHOT_CENTER, SHOT_MS, tryIntercept } from '../lib/basketball'

test('科比首次出手、连续命中和终场分别播报，重复同步同一帧不重播', () => {
  const cues = new CourtCues()
  const c = newCourt(true, 'free')
  c.players[0].style = 'kobe'
  const shoot = () => {
    assert.ok(chargeShot(c, 0))
    releaseShot(c, 0, shotCenter(c, 0) * shotTime(c.players[0]), true)
  }
  shoot()
  assert.equal(cues.read(c, 0), 'what')
  assert.equal(cues.read(structuredClone(c), 30), undefined)
  advanceCourt(c, 1.35, true)
  assert.equal(cues.read(c, 1350), undefined)
  advanceCourt(c, 0.75, true)
  shoot()
  assert.equal(cues.read(c, 3000), undefined)
  advanceCourt(c, 1.35, true)
  assert.equal(cues.read(c, 4350), 'out')
  assert.equal(cues.read(c, 4351), undefined)
  c.finished = true
  assert.equal(cues.read(c, 9100), 'out')
  assert.equal(cues.read(c, 12200), undefined)
})

test('防守台词只在科比夺球或封盖时响一次，尼克杨反抢只给球场音效', () => {
  const cues = new CourtCues()
  const c = newCourt(false)
  c.players[0].style = 'young'
  c.players[1].style = 'kobe'
  assert.equal(tryIntercept(c, 1), false)
  assert.equal(cues.read(c, 0), undefined)
  Object.assign(c.players[1], { x: 0.2, z: -0.5 })
  assert.ok(tryIntercept(c, 1))
  assert.equal(cues.read(c, 500), 'man')
  assert.equal(cues.read(structuredClone(c), 600), undefined)
  advanceCourt(c, 1.7, false)
  assert.ok(tryIntercept(c, 0))
  assert.equal(cues.read(c, 2200), 'steal')
  assert.equal(cues.read(c, 2300), undefined)
  advanceCourt(c, 1.7, false)
  assert.ok(chargeShot(c, 0))
  releaseShot(c, 0, SHOT_CENTER * SHOT_MS, false)
  c.result = 'blocked'
  assert.equal(cues.read(c, 4200), 'man')
  assert.equal(cues.read(c, 4310), undefined)
})

test('单人训练时隐藏的陪练球风不触发科比语音', () => {
  const cues = new CourtCues()
  const c = newCourt(true)
  c.players[1].style = 'kobe'
  assert.ok(chargeShot(c, 0))
  releaseShot(c, 0, SHOT_CENTER * SHOT_MS, true)
  assert.equal(cues.read(c, 0), undefined)
  c.finished = true
  assert.equal(cues.read(c, 9900), undefined)
})
