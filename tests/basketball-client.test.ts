import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { CourtEffects } from '../components/hall/basketball-effects'
import { CourtSession, snapshot } from '../components/hall/basketball-session'
import { CourtSound } from '../components/hall/basketball-sound'
import { HOOP, moveDuration, newCourt, tryDunk, type Match } from '../lib/basketball'

test('六名球员在运球收尾时预按投篮，另一只手误碰技能不丢蓄力，松开只出手一次', () => {
  for (const style of ['sniper', 'handle', 'guard', 'power', 'young', 'kobe'] as const) {
    for (const move of ['cross', 'between', 'behind', 'dash'] as const) {
      const s = new CourtSession(new CourtSound())
      s.start('free', style)
      s.drive(move)
      s.step(moveDuration(move, s.court.players[0]) - 0.12, 0)
      assert.ok(s.begin(), style + move)
      assert.ok(s.queuedShot)
      s.drive('cross')
      s.step(0.13, 0)
      assert.ok(s.court.players[0].charging)
      s.end(false)
      s.end(false)
      assert.equal(s.court.attempts, 1)
    }
  }
})

test('突破末段轻点可接篮下终结，远距离和手势取消不误投', () => {
  for (const cancel of [true, false]) {
    for (const close of [true, false]) {
      const s = new CourtSession(new CourtSound())
      s.start('free', 'power')
      if (close) s.court.players[0].z = HOOP.z + 4.1
      s.steer(0, -1)
      s.drive()
      s.step(0.11, 0)
      assert.ok(s.begin())
      assert.ok(s.queuedShot)
      s.end(cancel)
      s.step(0.14, 0)
      assert.equal(!!s.court.ball?.dunk, close && !cancel)
      assert.equal(s.began, null)
    }
  }
})

test('第一步落地即可预按胯下，冷却未到不提前执行，连按只缓存最后一招', () => {
  const s = new CourtSession(new CourtSound())
  s.start('free', 'kobe')
  s.drive('cross')
  s.step(0.16, 0)
  s.drive('behind')
  s.drive('between')
  assert.equal(s.nextMove, 'between')
  s.step(0.23, 0)
  assert.equal(s.court.players[0].move, 'cross')
  s.step(0.07, 0)
  assert.equal(s.court.players[0].move, 'between')
  assert.equal(s.nextMove, undefined)
})

test('失焦取消预按和蓄力不会出手，下一球仍能蓄力', () => {
  const s = new CourtSession(new CourtSound())
  s.start('free', 'sniper')
  s.drive('cross')
  s.step(moveDuration('cross', s.court.players[0]) - 0.09, 0)
  s.begin()
  s.end(true)
  s.step(0.1, 0)
  assert.equal(s.began, null)
  assert.ok(s.begin())
  s.end(true)
  assert.ok(s.begin())
  assert.equal(s.court.attempts, 0)
})

test('联机抢断或进球重置站位时，持续按住的方向仍生效，旧的出手不会延续', () => {
  const s = new CourtSession(new CourtSound())
  const match: Match = { id: 'court', a: 'a', b: 'b', ready: true, court: newCourt(false), status: 'playing' }
  s['receive'](match, 0)
  s.steer(1, 0)
  s.begin()
  const next = snapshot(match.court)
  next.turn = 1
  s['receive']({ ...match, court: next }, 0)
  s.step(0.05, 0)
  assert.ok(s.court.players[0].x > next.players[0].x)
  assert.equal(s.began, null)
  assert.equal(s.court.attempts, 0)
})

test('联机旧包到达时不打断刚接上的投篮', () => {
  const s = new CourtSession(new CourtSound())
  const match: Match = { id: 'court', a: 'a', b: 'b', ready: true, court: newCourt(false), status: 'playing' }
  s['receive'](match, 0)
  s.drive('behind')
  s.step(moveDuration('behind', s.court.players[0]) - 0.05, 0)
  const late = snapshot(s.court)
  s['actions'].shift() // 变向已送达
  s.step(0.06, 0)
  assert.ok(s.begin())
  s['receive']({ ...match, court: late }, 88)
  s.step(0.016, 0)
  assert.ok(s.court.players[0].charging)
  assert.notEqual(s.began, null)
  s.end(false)
  assert.equal(s.court.attempts, 1)
})

test('扣篮音效每个回合仅一次，检球后无多余进球声', () => {
  const sound = new CourtSound()
  const events: string[] = []
  sound.play = event => events.push(event)
  const s = new CourtSession(sound)
  s.start('free', 'power')
  s.court.players[0].z = HOOP.z + 1.4
  assert.ok(s.begin())
  for (let n = 0; n < 180; n++) s.step(1 / 60, 0)
  assert.equal(s.court.makes, 1)
  assert.deepEqual(events.filter(e => e === 'slam' || e === 'swish'), ['slam'])
})

test('不同刷新率下轨迹顶点有界，回合切换不拉线，重复确认不会再次触发冲击波', () => {
  for (const hz of [15, 60, 120, 165]) {
    const fx = new CourtEffects(), camera = new PerspectiveCamera(), pos = new Vector3()
    const court = newCourt(true, 'free')
    const p = court.players[0]
    p.style = 'power'
    p.dashLeft = 0.22
    for (let n = 0; n < hz; n++) fx.update(court, pos.set(n / hz, 1, 1), camera, 1 / hz, false)
    assert.ok(fx.mesh.visible)
    p.dashLeft = 0
    p.z = HOOP.z + 1.4
    assert.ok(tryDunk(court, 0))
    court.ball!.made = true
    fx.update(court, pos, camera, 1 / hz, true)
    const g = fx.mesh.geometry
    assert.ok(g.drawRange.count > 576 && g.drawRange.count <= g.getAttribute('position').count)
    assert.ok(g.getAttribute('position').array.every(Number.isFinite))
    for (let n = 0; n < hz; n++) fx.update(court, pos, camera, 1 / hz, true)
    assert.equal(fx.mesh.visible, false)
    fx.reset()
    fx.update(newCourt(false), pos, camera, 1 / hz, false)
    assert.equal(fx.mesh.visible, false)
    fx.dispose()
  }
})
