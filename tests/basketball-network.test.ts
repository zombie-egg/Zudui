import { strict as assert } from 'node:assert'
import { test, type TestContext } from 'node:test'
import { CourtSession } from '../components/hall/basketball-session'
import { CourtSound } from '../components/hall/basketball-sound'
import type { PlayStyle } from '../lib/basketball'
import { basketballDecision, basketballTick, currentBasketball, inviteBasketball } from '../lib/server/basketball'

type Options = { rtt: number | number[]; frames: number; boosted?: boolean; style?: PlayStyle }

test('防守方可预推方向，倒计时不能提前位移或封盖，开球后立即起步', t => {
  let now = 75_000
  t.mock.method(Date, 'now', () => now)
  const me = 'prestart-away@example.test', other = 'prestart-home@example.test'
  const invite = inviteBasketball(other, me)
  assert.ok(invite.ok)
  const { id } = invite.match
  const accepted = basketballDecision(me, id, 'accept', 'guard')
  assert.ok(accepted.ok)
  t.after(() => { basketballDecision(me, id, 'leave') })
  const start = accepted.match.court.players[1].z
  now += 1400
  basketballTick(me, id, { x: 0, z: 1 }, 'block')
  const pre = currentBasketball(me)!
  assert.equal(pre.court.players[1].blockLeft, 0)
  assert.equal(pre.court.players[1].z, start)
  now += 180
  const live = currentBasketball(me)!
  assert.ok(live.court.players[1].z > start + 0.25)
  assert.equal(live.court.players[1].blockLeft, 0)
})

// 只替换传输和时钟。双方的坐标、冷却、连招和收包预测仍由真实比赛代码计算。
async function replay(t: TestContext, options: Options, control: (session: CourtSession, frame: number) => void) {
  let now = 100_000
  let sequence = 0
  const events = new Map<number, { at: number; run: () => void }>()
  function schedule(run: () => void, delay: number) {
    events.set(++sequence, { at: now + delay, run })
    return sequence
  }
  async function advanceTo(end: number) {
    for (;;) {
      const next = [...events].sort((a, b) => a[1].at - b[1].at)[0]
      if (!next || next[1].at > end) break
      events.delete(next[0])
      now = next[1].at
      next[1].run()
      // 让 fetch 和 response.json() 的 Promise 在下一事件之前完成。
      await new Promise<void>(resolve => setImmediate(resolve))
    }
    now = end
  }
  t.mock.method(Date, 'now', () => Math.round(now))
  t.mock.method(performance, 'now', () => now)
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { setTimeout: schedule, clearTimeout: (id: number) => events.delete(id) },
  })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'window', previous)
    else Reflect.deleteProperty(globalThis, 'window')
  })

  const me = 'net-home@example.test'
  const away = 'net-away@example.test'
  const invite = inviteBasketball(me, away, options.style ?? 'handle')
  assert.ok(invite.ok)
  const { id } = invite.match
  assert.ok(basketballDecision(away, id, 'accept', 'guard').ok)
  t.after(() => { basketballDecision(me, id, 'leave') })
  now += 1600
  const initial = currentBasketball(me)!
  assert.ok(initial.ready)
  // 测试房间内模拟已授权的加成结果，不使用真实账号，不通过客户端请求该权限。
  if (options.boosted) initial.court.players[0].special = true
  const delays = Array.isArray(options.rtt) ? options.rtt : [options.rtt]
  let packets = 0
  t.mock.method(globalThis, 'fetch', (url: string, init: RequestInit) => new Promise<Response>(resolve => {
    const data = JSON.parse(String(init.body))
    const latency = delays[packets++ % delays.length] / 2
    schedule(() => {
      assert.equal(url, '/api/basketball')
      assert.equal(data.id, id)
      const result = basketballTick(me, id, { x: data.x, z: data.z }, data.input, data.heldMs)
      assert.ok(result.ok, '联机指令应通过服务器频率限制')
      // 在服务端回包时序列化，防止下一个 tick 的修改提前泄漏到客户端。
      const response = Response.json(result)
      schedule(() => resolve(response), latency)
    }, latency)
  }))
  const sound = new CourtSound()
  sound.setEnabled(false)
  const session = new CourtSession(sound)
  const warnings: string[] = []
  const disconnect = session.connect(structuredClone(initial), me, () => {}, message => {
    if (message) warnings.push(message)
  })
  const start = now
  const trace = []
  try {
    for (let frame = 0; frame < options.frames; frame++) {
      await advanceTo(start + frame * 1000 / 60)
      control(session, frame)
      session.step(1 / 60, 0)
      trace.push({ ...session.court.players[0] })
    }
  } finally {
    disconnect()
  }
  assert.deepEqual(warnings, [])
  assert.ok(packets > 2)
  const server = currentBasketball(away)!.court.players[0]
  assert.equal(!!server.special, !!options.boosted)
  return { trace, server }
}

for (const boosted of [false, true]) {
  test(`真人单挑 · ${boosted ? '加强' : '普通'}欧文持续反向推杆时不瞬移`, async t => {
    const { trace } = await replay(t, { rtt: 150, frames: 240, boosted }, (s, frame) => {
      if (frame % 24 === 0) s.steer(frame % 48 ? -1 : 1, 0)
    })
    // 普通跑动每帧约 6–8cm，允许平滑追赶，但不应在一帧内跳过半个身位。
    const peak = Math.max(...trace.slice(1).map((p, i) => Math.hypot(p.x - trace[i].x, p.z - trace[i].z)))
    assert.ok(peak < 0.24, `反向时单帧位移 ${peak.toFixed(3)}m`)
    for (let i = 0; i < trace.length; i += 24) {
      const direction = i % 48 ? -1 : 1
      assert.ok((trace[i + 23].x - trace[i].x) * direction > 0.25, '持续推杆应沿指定方向移动')
    }
  })
}

test('真人单挑 · 起步直行、短停再起步，持续前推时不被旧包拖回', async t => {
  const { trace, server } = await replay(t, { rtt: 200, frames: 162 }, (s, frame) => {
    if (frame === 0 || frame === 50) s.steer(0, -1)
    if (frame === 36 || frame === 76) s.steer(0, 0)
  })
  for (const [start, end] of [[0, 36], [50, 76]]) {
    const run = trace.slice(start, end)
    const back = Math.max(...run.slice(1).map((p, i) => p.z - run[i].z))
    assert.ok(back < 0.025, `直行时单帧回退 ${back.toFixed(3)}m`)
    assert.ok(run[0].z - run[run.length - 1].z > 0.5)
  }
  assert.equal(server.moving, false)
  assert.ok(Math.abs(trace[trace.length - 1].z - server.z) < 0.05)
})

for (const [rtt, style, boosted] of [[80, 'handle', false], [250, 'handle', false],
  [110, 'handle', true], [300, 'sniper', false]] as const) {
  test(`真人单挑 · ${rtt}ms 延迟的变向接胯下，不退回上一招或重复执行`, async t => {
    const { trace, server } = await replay(t, { rtt, style, boosted, frames: 80 }, (s, frame) => {
      if (frame === 8) { s.steer(1, 0); s.drive('cross') }
      if (frame === 18) { s.steer(-1, 0); s.drive('between') }
      if (frame === 11 || frame === 21) s.steer(0, 0)
    })
    const active = trace.filter(p => p.dashLeft > 0).map(p => p.move)
    assert.deepEqual(active.filter((move, i) => !i || active[i - 1] !== move), ['cross', 'between'])
    assert.equal(server.move, 'between')
    assert.equal(server.chain, 2)
  })
}

test('真人单挑 · 不等间隔回包不重置同一招的剩余冷却，也不吞掉预按', async t => {
  const { trace, server } = await replay(t, {
    rtt: [45, 35, 90, 215, 70, 300, 115, 250, 140], style: 'kobe', frames: 108,
  }, (s, frame) => {
    if (frame === 8) { s.steer(1, 0); s.drive('cross') }
    if (frame === 18) { s.steer(-1, 0); s.drive('between') }
    if (frame === 11 || frame === 21) s.steer(0, 0)
  })
  const cross = trace.filter(p => p.move === 'cross')
  assert.ok(cross.length > 0)
  assert.ok(cross.every((p, i) => !i || p.dashCooldown <= cross[i - 1].dashCooldown + 1e-6))
  assert.equal(server.chain, 2)
  assert.equal(server.move, 'between')
  assert.ok(trace.some(p => p.move === 'between' && p.dashLeft > 0))
})

test('真人单挑 · 弱网短时断续后松杆能停下，双方位置重新一致', async t => {
  const { trace, server } = await replay(t, { rtt: [40, 65, 650, 90, 215, 70, 170, 55], frames: 180 }, (s, frame) => {
    if (frame === 0) s.steer(0.65, 0)
    if (frame === 42) s.steer(0, 0)
  })
  const last = trace[trace.length - 1]
  assert.ok(server.x > trace[0].x + 0.5)
  assert.equal(server.moving || last.moving, false)
  assert.ok(Math.hypot(last.x - server.x, last.z - server.z) < 0.05)
})
