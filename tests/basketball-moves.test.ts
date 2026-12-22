import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import {
  BALL_RADIUS, DASH_SECONDS, FLIGHT_LIMIT, HOOP, INTERCEPT_COOLDOWN, INTERCEPT_RANGE, INTERCEPT_SECONDS,
  KOBE_READY_BALL, PLAY_STYLES, POSSESSION_SECONDS, shotTime, shotCenter, SHOT_CENTER, SHOT_MS, TWO_POINT_RADIUS, advanceCourt, canBlock, canDash,
  canDunk, cancelShot, chargeShot, dunkRange, finishFor, finishRelease, moveDuration, moveOnCourt, newCourt, releaseShot,
  canIntercept, defenseSkill, timingWindow, tryBlock, tryDash, tryDunk, tryIntercept, type Finish, type PlayStyle,
} from '../lib/basketball'

const idle = { x: 0, z: 0 }
const moves = ['cross', 'between', 'behind'] as const
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`)

test('变向、胯下、背后各有脚步路线，左右对称，长帧不丢位移', () => {
  for (const move of moves) {
    for (const direction of [-1, 1]) {
      const run = (frames: number) => {
        const court = newCourt(true, 'free')
        const p = court.players[0]
        p.x = p.z = 0
        assert.ok(tryDash(court, 0, { x: direction, z: 0 }, move))
        assert.equal(p.hand, -direction)
        for (let i = 0; i < frames; i++) advanceCourt(court, moveDuration(move) / frames, true)
        assert.equal(p.dashLeft, 0)
        return p
      }
      const single = run(1)
      const split = run(60)
      near(single.x, split.x)
      near(single.z, split.z)
      const [lateral, forward] = { cross: [1.25, 1.95], between: [0.97, 2.14], behind: [1.95, 0.79] }[move]
      near(single.x, lateral * direction)
      near(single.z, -forward)
    }
  }
})

test('一帧走完整段仍会被防守人截住，不能越线或穿人', () => {
  for (const move of moves) {
    const c = newCourt(false)
    const [p, q] = c.players
    p.x = p.z = 0
    Object.assign(q, { x: 1, z: 0 })
    assert.ok(tryDash(c, 0, { x: 1, z: 0 }, move))
    advanceCourt(c, moveDuration(move), false)
    assert.ok(p.x <= q.x)
    assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= 0.65)
    const edge = newCourt(true, 'free')
    Object.assign(edge.players[0], { x: -3.6, z: -4.6 })
    assert.ok(tryDash(edge, 0, { x: -1, z: 0 }, move))
    advanceCourt(edge, 0.5, true)
    assert.ok(edge.players[0].x >= -3.65 && edge.players[0].z >= -4.65)
  }
})

test('控球型可连三次，其余连两次，断连后重置', () => {
  for (const style of ['handle', 'guard', 'sniper', 'power', 'kobe', 'young'] as const) {
    const c = newCourt(true, 'free')
    const p = c.players[0]
    p.style = style
    const count = style === 'handle' ? 3 : 2
    for (let i = 0; i < count; i++) {
      const move = moves[i]
      assert.ok(tryDash(c, 0, idle, move))
      assert.equal(p.chain, i + 1)
      assert.ok(!tryDash(c, 0, idle, move))
      advanceCourt(c, moveDuration(move) + (style === 'handle' ? 0.04 : 0.11), true)
    }
    assert.ok(!canDash(c, 0))
    advanceCourt(c, 2, true)
    assert.equal(p.chain, 0)
    assert.ok(tryDash(c, 0, idle, 'between'))
    advanceCourt(c, 1.3, true)
    assert.equal(p.chain, 0)
  }
})

test('远投专长只在弧线外生效，交换球权不丢失双方特长', () => {
  const c = newCourt(false)
  const [a, b] = c.players
  a.x = 0
  a.z = HOOP.z + TWO_POINT_RADIUS
  a.style = 'sniper'
  b.style = 'guard'
  const onLine = timingWindow(c, 0, false)
  a.style = 'handle'
  near(timingWindow(c, 0, false), onLine)
  a.z += 0.1
  const outside = timingWindow(c, 0, false)
  a.style = 'sniper'
  near(timingWindow(c, 0, false), outside * 1.35)
  for (const style of ['sniper', 'handle'] as const) {
    const duel = newCourt(false)
    Object.assign(duel.players[0], { x: 0, z: 1, style })
    assert.ok(chargeShot(duel, 0))
    releaseShot(duel, 0, 930 * shotTime(duel.players[0]) / SHOT_MS, false)
    advanceCourt(duel, FLIGHT_LIMIT, false)
    assert.equal(duel.scores[0], style === 'sniper' ? 3 : 0)
  }
  assert.ok(tryBlock(c, 1))
  near(b.cooldown, 1.48)
  advanceCourt(c, c.seconds, false)
  assert.deepEqual(c.players.map(p => p.style), ['sniper', 'guard'])
  assert.equal(c.turn, 1)
})

test('篮下终结检查球权、距离、模式和时间，突破末段可衔接，起跳后锁定位置', () => {
  const c = newCourt(false)
  const p = c.players[0]
  assert.ok(!tryDunk(c, 0))
  assert.ok(!tryDunk(c, 1))
  p.x = 0
  p.z = HOOP.z + 3.7
  assert.ok(tryDash(c, 0, { x: 0, z: -1 }))
  assert.ok(!canDunk(c, 0))
  advanceCourt(c, DASH_SECONDS * 0.8, false)
  assert.ok(p.dashLeft > 0 && tryDunk(c, 0))
  const z = p.z
  assert.ok(!chargeShot(c, 0) && !tryDunk(c, 0) && !tryDash(c, 0, idle))
  moveOnCourt(c, 0, { x: 1, z: 1 }, 0.3, false)
  assert.equal(p.z, z)
  assert.equal(p.dashLeft, 0)
  assert.equal(c.attempts, 1)
  const shots = newCourt(true, 'spots')
  Object.assign(shots.players[0], { x: 0, z: -4 })
  assert.ok(!canDunk(shots, 0))
  const other = newCourt(true)
  Object.assign(other.players[0], { x: 0, z: -4 })
  assert.ok(chargeShot(other, 0) && !tryDunk(other, 0))
  other.players[0].charging = false
  other.seconds = 0
  assert.ok(!tryDunk(other, 0))
})

test('急停与后仰在收球时锁定，取消或结算后恢复普通脚步', () => {
  for (const move of ['cross', 'behind'] as const) {
    const c = newCourt(true, 'free')
    const p = c.players[0]
    moveOnCourt(c, 0, { x: 1, z: 0 }, 0.05, true)
    assert.ok(chargeShot(c, 0))
    assert.equal(p.jumper, 'pullup')
    cancelShot(c, 0)
    assert.equal(p.jumper, undefined)
    assert.ok(tryDash(c, 0, idle, move))
    advanceCourt(c, moveDuration(move) + 0.1, true)
    assert.equal(finishFor(c, 0), null)
    assert.ok(chargeShot(c, 0))
    advanceCourt(c, 0.82, true)
    assert.equal(p.chainLeft, 0)
    assert.equal(p.jumper, move === 'behind' ? 'fade' : 'pullup')
    releaseShot(c, 0, shotCenter(c, 0) * shotTime(c.players[0]), true)
    advanceCourt(c, FLIGHT_LIMIT, true)
    assert.equal(c.makes, 1)
    assert.equal(p.jumper, undefined)
  }
})

test('内线根据球风、角度和距离切换动作，外线保留蓄力跳投', () => {
  const cases: [PlayStyle, Finish, Finish, Finish][] = [
    // 同一球风分别从正面、侧翼和稍远处起跳。
    ['sniper', 'scoop', 'scoop', 'floater'],
    ['handle', 'clutch', 'reverse', 'clutch'],
    ['power', 'power', 'tomahawk', 'power'],
    ['guard', 'tomahawk', 'reach', 'reach'],
    ['young', 'scoop', 'reverse', 'scoop'],
    ['kobe', 'scoop', 'reverse', 'scoop'],
  ]
  for (const [style, front, wing, edge] of cases) {
    const c = newCourt(true, 'free')
    const p = c.players[0]
    p.style = style
    assert.equal(finishFor(c, 0), null)
    assert.equal(tryDunk(c, 0), false)
    assert.ok(chargeShot(c, 0))
    releaseShot(c, 0, shotCenter(c, 0) * shotTime(c.players[0]), true)
    assert.ok(c.ball && !c.ball.finish && !c.ball.dunk)
    assert.equal(c.shot, 'green')
    for (const sign of [-1, 1] as const) {
      for (const [x, z, kind] of [[0, 1.7, front], [sign * 1.25, 1.3, wing], [0, 2.5, edge]] as const) {
        const shot = newCourt(true, 'free')
        Object.assign(shot.players[0], { style, x, z: HOOP.z + z, hand: sign })
        assert.equal(finishFor(shot, 0), kind)
        assert.ok(tryDunk(shot, 0))
        const ball = shot.ball
        assert.ok(ball && ball.finish === kind)
        const dunk = kind === 'power' || kind === 'tomahawk'
        assert.equal(!!ball.dunk, dunk)
        assert.equal(finishFor(shot, 0), null)
        advanceCourt(shot, finishRelease(kind), true)
        assert.equal(shot.makes, 0)
        assert.ok(dunk ? ball.vy < 0 : ball.vy > 0)
        advanceCourt(shot, FLIGHT_LIMIT, true)
        assert.equal(shot.makes, 1, kind)
      }
    }
  }
})

test('拉杆先举球再收回，跨过身体换手后才二次上挑', () => {
  for (const hand of [-1, 1] as const) {
    for (const x of [0, hand * 1.4]) {
      const c = newCourt(true, 'free')
      const p = c.players[0]
      Object.assign(p, { x, z: -4.3, hand, style: 'handle' })
      assert.ok(tryDunk(c, 0))
      const b = c.ball
      assert.ok(b?.finish)
      const lateral = () => (b.x - p.x) * Math.cos(p.dir) - (b.z - p.z) * Math.sin(p.dir)
      assert.ok(lateral() * hand > 0)
      let peak = 0, drop = 0
      const dt = finishRelease(b.finish) / 90
      for (let i = 0; i < 90; i++) {
        advanceCourt(c, dt, true)
        peak = Math.max(peak, b.y)
        drop = Math.max(drop, peak - b.y)
      }
      assert.ok(drop > 0.25, '空中收球幅度应肉眼可见')
      assert.ok(lateral() * hand < 0 && b.vy > 0)
    }
  }
})

test('上篮和扣篮避开篮圈再向下穿网，压哨和长帧均只得一次分', () => {
  for (const style of PLAY_STYLES) {
    for (const distance of [1.13, dunkRange(style)]) {
      for (const step of [1 / 120, 0.13, 2]) {
        const c = newCourt(true)
        c.seconds = 0.01
        const p = c.players[0]
        Object.assign(p, { x: 0, z: HOOP.z + distance, style })
        assert.ok(tryDunk(c, 0))
        assert.equal(c.scores[0], 0)
        for (let i = 0; i < 300 && c.ball; i++) {
          const b = c.ball
          const radial = Math.hypot(b.x - HOOP.x, b.z - HOOP.z)
          assert.ok(b.made || Math.hypot(radial - HOOP.radius, b.y - HOOP.y) >= BALL_RADIUS + HOOP.tube)
          if (b.age < 0.5) assert.equal(c.makes, 0)
          if (b.dunk && b.age > 0.55) assert.equal(c.makes, 1)
          advanceCourt(c, step, true)
        }
        assert.ok(c.finished)
        assert.equal(c.makes, 1)
        assert.equal(c.streak, 1)
        assert.equal(c.scores[0], 1)
      }
    }
  }
})

test('力量型起跳更远且抗干扰，护框型能在正面及时封盖，身后与晚跳均无效', () => {
  const practice = newCourt(true, 'free')
  Object.assign(practice.players[0], { x: 0, z: HOOP.z + 2.4, style: 'guard' })
  assert.equal(finishFor(practice, 0), 'reach')
  practice.players[0].style = 'power'
  assert.equal(finishFor(practice, 0), 'power')
  function contest(style: PlayStyle, defense: PlayStyle, offset: number, delay: number, behind = false) {
    const c = newCourt(false)
    Object.assign(c.players[0], { x: 0, z: -3.82, style })
    Object.assign(c.players[1], { x: offset, z: behind ? -3 : -4.65, style: defense })
    assert.ok(tryDunk(c, 0))
    advanceCourt(c, delay, false)
    if (delay >= 0.30) assert.ok(!canBlock(c, 1))
    else assert.ok(tryBlock(c, 1))
    advanceCourt(c, FLIGHT_LIMIT, false)
    assert.equal(c.turn, c.result === 'blocked' ? 1 : 0)
    assert.equal(c.makes, c.result === 'blocked' ? 0 : 1)
    return c.result
  }
  assert.equal(contest('handle', 'sniper', -0.30, 0.12), 'blocked')
  assert.equal(contest('handle', 'sniper', 0.30, 0.12), 'made')
  assert.equal(contest('power', 'sniper', -0.30, 0.12), 'made')
  assert.equal(contest('power', 'guard', -0.30, 0.12), 'blocked')
  assert.equal(contest('power', 'guard', 0, 0.12, true), 'made')
  assert.equal(contest('handle', 'guard', 0, 0.46), 'made')
  assert.equal(contest('power', 'guard', 0, 0.32), 'made')
})

test('科比中远距离锁定后仰，实际出手点与抬球位置一致', () => {
  for (const [x, z] of [[0, HOOP.z + 2.71], [-2.8, -4.6], [2, -1], [3.65, 2.3]]) {
    const c = newCourt(true, 'free')
    Object.assign(c.players[0], { x, z, style: 'kobe', moving: true })
    assert.equal(finishFor(c, 0), null)
    assert.ok(!tryDunk(c, 0) && chargeShot(c, 0))
    assert.equal(c.players[0].jumper, 'fade')
    releaseShot(c, 0, shotCenter(c, 0) * shotTime(c.players[0]), true)
    assert.ok(c.ball && !c.ball.finish)
    near(c.ball.y, KOBE_READY_BALL.y)
    near(Math.hypot(c.ball.x - x, c.ball.z - z), KOBE_READY_BALL.z)
    advanceCourt(c, FLIGHT_LIMIT, true)
    assert.equal(c.makes, 1)
  }
})

test('尼克杨左右大变向，只有对位科比才提升投篮容错并可快速三连', () => {
  for (const direction of [-1, 1]) {
    for (const frames of [1, 45]) {
      const c = newCourt(true, 'free')
      Object.assign(c.players[0], { style: 'young', x: 0, z: 0 })
      assert.ok(tryDash(c, 0, { x: direction, z: 0 }, 'cross'))
      for (let i = 0; i < frames; i++) advanceCourt(c, moveDuration('cross') / frames, true)
      near(c.players[0].x, 1.8 * direction)
      near(c.players[0].z, -1.95)
    }
  }
  const boosted = newCourt(true, 'free')
  Object.assign(boosted.players[0], { style: 'young', special: true, x: 0, z: 0 })
  assert.ok(tryDash(boosted, 0, { x: 1, z: 0 }, 'cross'))
  advanceCourt(boosted, 0.4, true)
  assert.ok(boosted.players[0].x > 1.8 && boosted.players[0].x < 2.4)
  const duel = newCourt(false)
  const normal = timingWindow(duel, 0, false)
  duel.players[0].style = 'young'
  near(timingWindow(duel, 0, false), normal)
  duel.players[1].style = 'kobe'
  near(timingWindow(duel, 0, false), normal * 1.35)
  for (const move of moves) {
    assert.ok(tryDash(duel, 0, idle, move))
    advanceCourt(duel, moveDuration(move) + 0.04, false)
  }
  assert.equal(duel.players[0].chain, 3)
  assert.equal(canDash(duel, 0), false)
})

test('全部对位按角色和距离校验拦截，持球人、跳起的防守方和投篮离手后不可断球', () => {
  for (const attack of PLAY_STYLES) {
    for (const defense of PLAY_STYLES) {
      const c = newCourt(false)
      c.players[0].style = attack
      c.players[1].style = defense
      const skill = defense === 'kobe' ? 'elbow' : 'steal'
      assert.equal(defenseSkill(c, 0), null)
      assert.equal(defenseSkill(c, 1), skill)
      const range = defense === 'young' && attack === 'kobe' ? INTERCEPT_RANGE.rival : INTERCEPT_RANGE[skill]
      Object.assign(c.players[1], { x: c.players[0].x, z: c.players[0].z - range - 0.01 })
      assert.equal(tryIntercept(c, 1), false)
      c.players[1].z += 0.01
      assert.equal(tryIntercept(c, 0), false)
      assert.equal(canIntercept(c, 1), !!skill)
      assert.ok(tryBlock(c, 1))
      assert.equal(tryIntercept(c, 1), false)
      advanceCourt(c, 1, false)
      assert.ok(chargeShot(c, 0))
      releaseShot(c, 0, SHOT_CENTER * SHOT_MS, false)
      assert.equal(tryIntercept(c, 1), false)
      assert.equal(c.turn, 0)
      assert.equal(c.interception, undefined)
    }
  }
})

test('原地断球打断蓄力、突破并重置攻时，护球结束才可反抢，动作和结果不重复触发', () => {
  const c = newCourt(false)
  Object.assign(c.players[0], { x: 0, z: -3.5, style: 'kobe' })
  Object.assign(c.players[1], { x: 0, z: -4.3, style: 'young' })
  c.seconds = 0.05
  assert.ok(chargeShot(c, 0) && tryIntercept(c, 1))
  assert.deepEqual(c.players.map(p => [p.x, p.z, p.style]), [[0, -3.5, 'kobe'], [0, -4.3, 'young']])
  assert.equal(c.turn, 1)
  assert.equal(c.seconds, POSSESSION_SECONDS)
  assert.equal(c.interception?.kind, 'steal')
  assert.equal(c.interception?.seq, 1)
  assert.equal(c.players[0].charging, false)
  assert.equal(c.players[0].jumper, undefined)
  assert.ok(!chargeShot(c, 1) && !tryDash(c, 1, idle) && !tryDunk(c, 1))
  advanceCourt(c, INTERCEPT_SECONDS, false)
  assert.ok(canDunk(c, 1))
  assert.ok(!tryIntercept(c, 0) && !tryIntercept(c, 1))
  advanceCourt(c, INTERCEPT_COOLDOWN - INTERCEPT_SECONDS, false)
  assert.equal(c.interception?.left, 0)
  assert.ok(canIntercept(c, 0)) // 护球结束后，贴在身后的科比也可反抢
  c.players[0].z = c.players[1].z - 0.8
  assert.ok(tryDash(c, 1, idle, 'cross') && tryIntercept(c, 0))
  assert.equal(c.turn, 0)
  assert.equal(c.interception?.kind, 'elbow')
  assert.equal(c.interception?.seq, 2)
  assert.equal(c.players[1].dashLeft, 0)
  assert.equal(c.attempts, 0)
  assert.deepEqual(c.scores, [0, 0])
})

test('科比前后贴身均可拦截，收球距离更短，换手只保护动作本身', () => {
  for (const special of [false, true]) {
    const c = newCourt(false)
    const [a, d] = c.players
    Object.assign(a, { x: 0, z: 0, dir: Math.PI, style: 'handle' })
    Object.assign(d, { x: 0, z: 0.7, style: 'kobe', special })
    assert.ok(canIntercept(c, 1))
    const reach = special ? 1.55 : 1
    d.z = -0.95 * reach
    assert.ok(canIntercept(c, 1))
    assert.ok(chargeShot(c, 0))
    assert.equal(tryIntercept(c, 1), false)
    d.z = -0.8 * reach
    assert.ok(canIntercept(c, 1))
    cancelShot(c, 0)
    assert.ok(tryIntercept(c, 1))
    assert.equal(c.players[1].interceptCooldown, INTERCEPT_COOLDOWN)
  }
  for (const move of ['between', 'behind'] as const) {
    const c = newCourt(false)
    const [a, d] = c.players
    Object.assign(d, { x: a.x, z: a.z - 0.75, style: 'kobe' })
    assert.ok(tryDash(c, 0, idle, move))
    assert.equal(tryIntercept(c, 1), false)
    advanceCourt(c, a.dashLeft + 0.01, false)
    Object.assign(d, { x: a.x, z: a.z - 0.75 })
    assert.ok(tryIntercept(c, 1))
  }
})

test('尼克杨对科比仍可在原有 1.4 范围内抢断后仰蓄力', () => {
  const c = newCourt(false)
  c.players[0].style = 'kobe'
  Object.assign(c.players[1], { style: 'young', x: c.players[0].x, z: c.players[0].z - 1.4 })
  assert.ok(chargeShot(c, 0) && tryIntercept(c, 1))
})
