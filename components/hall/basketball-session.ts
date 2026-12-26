import {
  canQueueShot, tryTaunt, SHOT_MS, FLIGHT_LIMIT, BLOCKED_LIMIT, advanceCourt, cancelShot, canShoot, chargeShot, courtStep, moveOnCourt, moveSpeed, newCourt, releaseShot,
  canDash, canIntercept, finishFor, finishTempo, finishRelease, inputWindow, tryBlock, tryDash, tryDunk, tryIntercept, type Court, type DriveMove, type Match, type PlayStyle, type PracticeMode,
} from '../../lib/basketball'
import { createBot } from '../../lib/basketball-bot'
import { CourtSound } from './basketball-sound'
import { CourtCues } from './basketball-cues'

export type Training = PracticeMode | 'rookie' | 'pro'
type Input = 'press' | 'release' | 'cancel' | 'block' | 'taunt' | 'intercept' | DriveMove | 'dunk'
type Command = { input: Input; heldMs?: number; x?: number; z?: number }
type Motion = { x: number; z: number }
const zero = () => ({ x: 0, z: 0 })

export function acceptsMove(c: Court, side: 0 | 1) {
  const p = c.players[side]
  return canDash(c, side) || (!c.finished && !c.ball && c.mode !== 'spots' && c.turn === side &&
    !p.charging && !p.taunt && !p.interceptLeft && p.dashCooldown > 0 && p.dashCooldown <= inputWindow(p))
}

export function snapshot(c: Court): Court {
  return {
    ...c, scores: [...c.scores], players: [{ ...c.players[0] }, { ...c.players[1] }],
    ball: c.ball && { ...c.ball }, interception: c.interception && { ...c.interception },
  }
}

// The render loop owns a local simulation. Only server replies reach the online scoreboard.
export class CourtSession {
  court = newCourt(true)
  constructor(readonly sound: CourtSound) {}
  side: 0 | 1 = 0
  private stick = zero()
  queuedShot = false
  private tapFinish = false
  began: number | null = null
  private bot?: ReturnType<typeof createBot>
  private yaw = 0
  private source?: Match
  private receivedAt = 0
  private remoteMotion = zero()
  private correction = zero()
  private defenseStartRtt?: number
  // Only the most recent in-flight input window is needed. Store turns, not every render frame.
  private steering: (Motion & { at: number })[] = []
  private actions: Command[] = []
  private buffered?: { command: { input: DriveMove } & Motion; expires: number }
  private wake?: () => void
  private lastSound = ''
  private lastVelocity = 0
  private cues = new CourtCues()

  private prepareSound(c: Court) {
    this.cues = new CourtCues()
    this.lastSound = ''
    this.lastVelocity = 0
    this.sound.stopVoice()
    if (c.players[0].style === 'kobe' || (c.mode === 'duel' && c.players[1].style === 'kobe')) this.sound.preloadVoice()
  }

  start(mode: Training, style: PlayStyle, opponent?: PlayStyle, special = false) {
    this.bot = mode === 'rookie' || mode === 'pro' ? createBot(mode) : undefined
    this.court = mode === 'rookie' || mode === 'pro' ? newCourt(false) : newCourt(true, mode)
    this.court.players[0].style = style
    if (special) this.court.players[0].special = true
    this.court.players[1].style = opponent ?? (mode === 'pro' ? 'power' : 'handle')
    this.clearBuffer()
    this.side = 0
    this.source = undefined
    this.remoteMotion = zero()
    this.correction = zero()
    this.steering.length = 0
    this.actions = []
    this.prepareSound(this.court)
    this.stick = zero()
    this.yaw = 0
    this.began = null
  }

  steer(x: number, z: number) {
    const moving = Math.hypot(x, z) > 0.08
    const wasMoving = Math.hypot(this.stick.x, this.stick.z) > 0.08
    const reversed = this.stick.x * x + this.stick.z * z < -0.08
    this.stick.x = x
    this.stick.z = z
    if (moving !== wasMoving || reversed) {
      this.defenseStartRtt = undefined
      if (this.source && this.side !== this.court.turn) this.correction = zero()
      this.wake?.()
    }
  }

  private motion(): Motion {
    const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw)
    const scale = Math.max(1, Math.hypot(this.stick.x, this.stick.z))
    return {
      x: (this.stick.x * cos + this.stick.z * sin) / scale,
      z: (this.stick.z * cos - this.stick.x * sin) / scale,
    }
  }

  private rememberMotion(motion: Motion) {
    const last = this.steering[this.steering.length - 1]
    if (last && Math.hypot(motion.x - last.x, motion.z - last.z) < 0.015) return
    if (this.steering.length === 32) this.steering.shift()
    this.steering.push({ ...motion, at: performance.now() })
  }

  // The server integrates the previous direction up to the tick. Replay recent
  // local turns in order instead of applying the newest direction to the whole RTT.
  private replaySteering(now: number, roundTrip: number) {
    const defending = this.side !== this.court.turn
    const first = this.steering[0]
    let windowMs = Math.min(roundTrip, defending ? 320 : 220)
    if (defending && first && Math.hypot(first.x, first.z) > 0.08 &&
        Math.hypot(this.stick.x, this.stick.z) > 0.08 && roundTrip <= 320) {
      // 连续移动时，服务端已算到本包抵达时。还需预测的是起步上行
      // 与本次下行的时间，而不是把本次突增的延迟算两遍。
      this.defenseStartRtt ??= roundTrip
      windowMs = (this.defenseStartRtt + roundTrip) / 2
    } else {
      this.defenseStartRtt = undefined
    }
    const from = now - windowMs
    for (let n = 0; n < this.steering.length; n++) {
      const sample = this.steering[n]
      const end = this.steering[n + 1]?.at ?? now
      const duration = end - (defending && n === 0 ? from : Math.max(sample.at, from))
      if (!defending) {
        if (duration > 0) moveOnCourt(this.court, this.side, sample, duration / 1000, false)
      } else {
        // 防守不能用整个往返时间跨一步，否则贴身和侧滑的方向会改变。
        for (let left = duration; left > 0; left -= 20) {
          moveOnCourt(this.court, this.side, sample, Math.min(20, left) / 1000, false)
        }
      }
    }
  }

  private reconcile(dt: number, motion: Motion) {
    const p = this.court.players[this.side]
    if (p.dashLeft || (this.court.turn === this.side && this.court.ball?.finish)) return
    const error = Math.hypot(this.correction.x, this.correction.z)
    if (!error) return
    // Do not let a stale snapshot overpower the stick during a reversal.
    const speed = Math.hypot(motion.x, motion.z)
    const opposing = this.correction.x * motion.x + this.correction.z * motion.z < 0
    const limit = speed > 0.08 && opposing && !p.charging ? 1.7 * Math.min(1, speed) : 3.1
    const fraction = Math.min(1 - Math.exp(-dt * 13), limit * dt / error)
    const dx = this.correction.x * fraction, dz = this.correction.z * fraction
    if (this.court.turn !== this.side) {
      const point = courtStep(this.court, this.side, dx, dz, false)
      p.x = point.x
      p.z = point.z
    } else {
      p.x += dx
      p.z += dz
    }
    this.correction.x *= 1 - fraction
    this.correction.z *= 1 - fraction
  }

  private apply({ input, heldMs, x, z }: Command) {
    const c = this.court, i = this.side
    if (input === 'taunt') return tryTaunt(c, i)
    if (input === 'press') return chargeShot(c, i)
    if (input === 'block') return tryBlock(c, i)
    // 抢断立即换球权。联机时不能在未确认的本地快照上提前夺球。
    if (input === 'intercept') return this.source ? canIntercept(c, i) : tryIntercept(c, i)
    if (input === 'dunk') return tryDunk(c, i)
    if (input === 'dash' || input === 'behind' || input === 'cross' || input === 'between') {
      return tryDash(c, i, { x: x ?? 0, z: z ?? 0 }, input)
    }
    if (input === 'cancel') cancelShot(c, i)
    else if (c.players[i].charging) releaseShot(c, i, heldMs ?? 0, c.mode !== 'duel')
    return true
  }

  private send(command: Command) {
    if (this.source && (!this.source.ready || this.actions.length >= 6)) return false
    if (this.interceptPending) return false
    if (!this.apply(command)) return false
    if (this.source) {
      if (command.input === 'block') {
        this.correction = zero()
        this.defenseStartRtt = undefined
      }
      this.actions.push(command)
      this.wake?.()
    }
    return true
  }

  get nextMove() { return this.buffered?.command.input }

  get confirmed() { return this.source?.court ?? this.court }

  get interceptPending() {
    return this.actions.some(action => action.input === 'intercept')
  }

  taunt() {
    if (this.began !== null) return
    if (this.send({ input: 'taunt' })) this.clearBuffer()
  }

  intercept() {
    this.sound.unlock()
    if (this.began !== null || !canIntercept(this.court, this.side)) return false
    this.clearBuffer()
    return this.send({ input: 'intercept' })
  }

  begin() {
    this.sound.unlock()
    this.clearBuffer()
    if (this.court.turn !== this.side) return this.send({ input: 'block' })
    if (this.began != null) return false
    // 'dunk' is the existing close-range wire command. The server chooses the
    // finish. Leave began null so lifting the same finger never fires a jumper.
    if (finishFor(this.court, this.side)) return this.send({ input: 'dunk' })
    if (canQueueShot(this.court, this.side)) {
      this.queuedShot = true
      return true
    }
    if (!this.send({ input: 'press' })) return false
    this.began = performance.now()
    return true
  }

  end(cancel: boolean) {
    // Keep a quick tap only for an in-range finish. A jump shot still requires a hold.
    this.tapFinish = !cancel && this.queuedShot
    this.queuedShot = false
    if (this.began == null) return
    const heldMs = Math.min(SHOT_MS * 1.3, performance.now() - this.began)
    this.began = null
    this.send(cancel ? { input: 'cancel' } : { input: 'release', heldMs })
  }

  clearBuffer() {
    this.tapFinish = false
    this.queuedShot = false
    this.buffered = undefined
  }

  drive(move: DriveMove = 'dash') {
    // A held shot wins over a second thumb still tapping a crossover.
    if (this.began !== null || this.queuedShot || !acceptsMove(this.court, this.side)) return
    this.sound.unlock()
    this.clearBuffer()
    const command = { input: move, ...this.motion() }
    if (canDash(this.court, this.side)) {
      if (this.send(command)) this.sound.play(move === 'dash' ? 'dash' : 'cut')
    } else {
      // Store just the next cut (including its direction), never a string of stale taps.
      this.buffered = { command, expires: performance.now() + inputWindow(this.court.players[this.side]) * 1000 + 65 }
    }
  }

  private effects() {
    const c = this.court, b = c.ball
    const confirmed = this.confirmed
    const cue = this.cues.read(confirmed, performance.now())
    if (cue === 'steal' || (cue === 'man' && !b)) this.sound.play('block')
    if (cue && cue !== 'steal') this.sound.voice(cue)
    const gathering = b?.finish && b.age * finishTempo(c.players[c.turn]) < finishRelease(b.finish)
    // Score sounds require a confirmed shot. A lingering result after check-in is not a new shot.
    const result = confirmed.ball && confirmed.attempts === c.attempts ? confirmed.result : null
    const event = confirmed.finished ? 'whistle' : result === 'blocked' ? 'block' :
      result === 'made' ? confirmed.ball?.dunk ? 'slam' : 'swish' : b ? b.dunk || gathering ? 'dash' : 'release' : ''
    const key = c.attempts + event
    if (event && key !== this.lastSound) {
      this.sound.play(event)
    }
    if (b && !gathering && !b.made && b.y > 2.1 && this.lastVelocity < -0.5 && b.vy > this.lastVelocity + 1) {
      this.sound.play('rim')
    }
    this.lastVelocity = b?.vy ?? 0
    this.lastSound = key
  }

  step(dt: number, yaw: number) {
    this.yaw = yaw
    const c = this.court, i = this.side
    const online = this.source
    if (c.finished || (online && !online.ready)) return
    // 只在本机额外保留 200ms 的减速窗口，断网时不无限预测。
    const age = online ? performance.now() - this.receivedAt : 0
    if (age > 750) return
    const motion = this.motion()
    const solo = c.mode !== 'duel'
    if (this.buffered && (performance.now() > this.buffered.expires || c.turn !== i || c.ball)) this.clearBuffer()
    // Predict motion and the arc between packets, never predict a change of possession.
    if (online) {
      this.rememberMotion(motion)
      // Briefly coast to a stop after the server expires the last input.
      if (age > 550) {
        const scale = (750 - age) / 200
        motion.x *= scale
        motion.z *= scale
      }
      this.reconcile(dt, motion)
      if (!c.ball && c.seconds <= dt) return
      if (c.ball && c.ball.age + dt >= (c.result === 'blocked' ? BLOCKED_LIMIT : FLIGHT_LIMIT)) return
    }
    for (let left = dt; left > 0;) {
      const d = Math.min(left, 1 / 50)
      moveOnCourt(c, i, motion, d, solo)
      this.bot?.(c, d)
      if (online) {
        // 长时间没有新方向时收敛预测，避免对手滑过头又被拉回。
        const scale = Math.min(1, Math.max(0, (375 - age) / 155))
        const remote = this.remoteMotion
        moveOnCourt(c, i === 0 ? 1 : 0, scale === 1 ? remote : { x: remote.x * scale, z: remote.z * scale }, d, false)
      }
      advanceCourt(c, d, solo)
      // Consume a buffered cut on the first eligible physics tick, even in a long render frame.
      if (this.buffered && canDash(c, i)) {
        const { command } = this.buffered
        this.clearBuffer()
        if (this.send(command)) this.sound.play(command.input === 'dash' ? 'dash' : 'cut')
      }
      left -= d
    }
    if ((this.queuedShot || this.tapFinish) && !c.players[i].dashLeft) {
      const hold = this.queuedShot
      this.clearBuffer()
      if (c.turn === i && canShoot(c, i) && (hold || finishFor(c, i))) this.begin()
    }
    if (!canShoot(c, i) && !(online && canQueueShot(c, i))) this.began = null
    this.effects()
  }

  private receive(match: Match, roundTrip: number) {
    const now = performance.now()
    const prev = this.source
    const interval = (now - this.receivedAt) / 1000
    this.receivedAt = now
    this.source = match
    const before = this.court
    const next = this.court = snapshot(match.court)
    this.remoteMotion = zero()
    this.correction = zero()
    if (prev?.id !== match.id || before.turn !== next.turn || (prev.court.ball && !next.ball) || next.finished || !match.ready) {
      this.defenseStartRtt = undefined
      this.actions.length = 0
      this.clearBuffer()
      this.began = null
      // Pointer capture can span a steal or a check-in; there may be no new pointermove.
      if (prev?.id !== match.id || next.finished) this.stick = zero()
      this.steering.length = 0
      this.effects()
      return
    }
    const i = this.side
    const j = i === 0 ? 1 : 0
    const rival = next.players[j], last = prev.court.players[j]
    if (match.opponentMotion) {
      this.remoteMotion = match.opponentMotion
    } else if (rival.moving && interval > 0 && interval < 0.4) {
      const speed = moveSpeed(rival, next.turn !== j)
      this.remoteMotion = { x: (rival.x - last.x) / interval / speed, z: (rival.z - last.z) / interval / speed }
    }
    const player = next.players[i], old = before.players[i]
    // "Received" does not necessarily mean "executed": a follow-up can still
    // be waiting on the server cooldown. Keep this local cut until resolved.
    const pendingCut = next.turn === i && !next.ball && !player.charging && !player.fall && old.chain > 0 &&
      (match.queuedMove === old.move || this.actions.some(action => action.input === old.move))
    if (pendingCut) {
      Object.assign(player, {
        x: old.x, z: old.z, dir: old.dir, moving: old.moving, move: old.move, hand: old.hand,
        dashX: old.dashX, dashZ: old.dashZ, dashLeft: old.dashLeft, dashCooldown: old.dashCooldown,
        chain: old.chain, chainLeft: old.chainLeft, lastCut: old.lastCut,
      })
    }
    // A delayed dribble snapshot must not rewind a charge to before the gather.
    const gather = old.charging && canQueueShot(next, i) && player.dashLeft < next.seconds
      ? player.dashLeft : 0
    if (gather) {
      advanceCourt(next, gather, false)
      if (this.began !== null && !this.actions.some(a => a.input === 'press')) chargeShot(next, i)
    }
    // A tap can arrive while another packet is in flight. Replay only unacknowledged inputs.
    for (const action of this.actions) {
      if (pendingCut && (action.input === 'dash' || action.input === 'cross' ||
          action.input === 'between' || action.input === 'behind')) continue
      this.apply(action)
    }
    const delay = Math.max(0, Math.min(roundTrip / 2000, 0.095) - gather)
    // 旧移动包和同次盖帽的确认都不能让防守者退回起跳点或重新起跳。
    // 服务端拒绝盖帽时，队列和回包均无盖帽，正常恢复权威位置。
    const sameBlock = next.turn !== i && old.cooldown > 0 &&
      (player.blockLeft > 0 || this.actions.some(a => a.input === 'block'))
    if (!sameBlock && !pendingCut && !player.dashLeft && !player.charging && !next.ball?.finish) {
      this.replaySteering(now, roundTrip)
    }
    moveOnCourt(next, j, this.remoteMotion, delay, false)
    if (!pendingCut && !next.ball && next.players[next.turn].dashCooldown && next.seconds > delay) {
      const drive = next.players[next.turn], previous = before.players[next.turn]
      const ahead = drive.move === previous.move && drive.chain === previous.chain
        ? drive.dashLeft - previous.dashLeft : 0
      advanceCourt(next, Math.min(next.seconds - 0.001, Math.max(delay, ahead)), false)
      // A late snapshot may still contain the recovery after the planted step.
      // Keep the same cut's local clock monotone within the server's queue window.
      if (drive === player && drive.chain > 0 && drive.chain === old.chain && drive.move === old.move &&
          drive.dashCooldown <= inputWindow(drive)) {
        drive.dashCooldown = Math.max(drive.dashLeft, Math.min(drive.dashCooldown, old.dashCooldown))
      }
    }
    if (sameBlock) {
      player.x = old.x
      player.z = old.z
      player.blockLeft = old.blockLeft
      player.closeout = old.closeout
      player.dir = old.dir
    } else if (next.turn !== i || !next.ball?.finish) {
      this.correction = { x: player.x - old.x, z: player.z - old.z }
      player.x = old.x
      player.z = old.z
    }
    if (next.ball && (match.court.ball || next.ball.finish)) {
      const age = next.ball.age
      // An earlier tick can still be in flight when a tap starts the gather.
      // Replaying that local tap must not rewind the animation to its first frame.
      const lead = before.attempts === next.attempts ? (before.ball?.age ?? 0) - age : 0
      const catchUp = Math.max(match.court.ball ? delay : 0, Math.min(0.15, lead))
      const end = next.result === 'blocked' ? BLOCKED_LIMIT : FLIGHT_LIMIT
      advanceCourt(next, Math.min(catchUp, end - age - 0.001), false)
    }
    this.effects()
  }

  connect(match: Match, me: string, update: (value: Match) => void, warn: (message: string) => void) {
    this.bot = undefined
    if (this.source?.id !== match.id) this.prepareSound(match.court)
    this.side = match.a === me ? 0 : 1
    this.receive(match, 0)
    let active = true, sendingAction = false, replacements = 0
    let current: AbortController | null = null
    let timer = 0, urgent = false, lastSent = -Infinity
    let lastUrgent = -Infinity, serial = match.motionSeq ?? 0
    // 防守起步、急反向和松杆都可取代在途的纯方向包。技能必须串行；
    // 最多连续替换三次，避免快速摇杆永远收不到比赛状态。
    const schedule = () => {
      if (!active || this.source?.status === 'done') return
      const immediate = urgent && this.source?.ready && this.court.turn !== this.side
      if (current && (!immediate || sendingAction || replacements >= 3)) return
      window.clearTimeout(timer)
      const period = urgent || this.actions.length ? 70 : 140
      const delay = (immediate ? lastUrgent : lastSent) + period - performance.now()
      if (delay > 0) timer = window.setTimeout(schedule, delay)
      else void tick(this)
    }
    async function tick(self: CourtSession) {
      if (current) {
        replacements++
        current.abort()
      }
      const controller = current = new AbortController()
      const timeout = window.setTimeout(() => controller.abort(), 3200)
      const started = performance.now()
      lastSent = started
      const command = self.actions[0]
      sendingAction = !!command
      if (sendingAction || urgent) lastUrgent = started
      urgent = false
      const motionSeq = ++serial
      self.steering.length = 0
      self.rememberMotion(self.motion())
      try {
        const response = await fetch('/api/basketball', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'tick', id: match.id, motionSeq, ...self.motion(), ...command }),
          signal: controller.signal,
        })
        const data = await response.json() as { ok: boolean; match?: Match; error?: string }
        if (!active || current !== controller) return
        if (!data.ok || !data.match) {
          if ([409, 401, 403].includes(response.status)) active = false
          warn(data.error ?? '球局连接中断')
          self.actions.length = 0
          return
        }
        if (data.match.motionSeq !== undefined) serial = Math.max(serial, data.match.motionSeq)
        if (command && command === self.actions[0]) self.actions.shift()
        // A dropped cancel/release may leave the server holding a ball indefinitely.
        if (data.match.court.players[self.side].charging && self.began == null && !self.actions.length) {
          self.actions.push({ input: 'cancel' })
        }
        self.receive(data.match, performance.now() - started)
        update(data.match)
        warn('')
      } catch {
        if (active && current === controller) {
          // Do not replay an ambiguous release or dash after a timeout.
          self.actions.length = 0
          self.clearBuffer()
          self.began = null
          warn('网络波动，正在重连…')
        }
      } finally {
        window.clearTimeout(timeout)
        if (current === controller) {
          current = null
          replacements = 0
          schedule()
        }
      }
    }
    this.wake = () => {
      urgent = true
      schedule()
    }
    schedule()
    return () => {
      active = false
      current?.abort()
      window.clearTimeout(timer)
      this.actions.length = 0
      this.steering.length = 0
      this.wake = undefined
    }
  }
}
