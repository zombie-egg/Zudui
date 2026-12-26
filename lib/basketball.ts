export const HOOP = { x: 0, y: 2.62, z: -5.78, radius: 0.31, tube: 0.032, board: -6.20 }
export const BALL_RADIUS = 0.135
export const READY_BALL = { x: 0, y: 1.96, z: 0.36 }
export const KOBE_READY_BALL = { x: 0, y: 2.05, z: 0.08 }
export const DRIBBLE_BALL = { x: -0.46, y: 0.9, z: 0.25 }
export const TWO_POINT_RADIUS = 6.35
export const BLOCK_SECONDS = 0.62
export const BLOCK_COOLDOWN = 2.2
export const INTERCEPT_SECONDS = 0.4
export const INTERCEPT_COOLDOWN = 1.6
export const INTERCEPT_RANGE = { elbow: 1.17, steal: 1.00, rival: 1.45 } as const
export const DASH_SECONDS = 0.24
export const DASH_COOLDOWN = 2.5
export const DASH_DISTANCE = 2.2
export const FLIGHT_LIMIT = 1.95
export const BLOCKED_LIMIT = 1
export const SHOT_MS = 1100
export const SHOT_CENTER = 0.63
export const SHOT_WINDOW = 0.12
export const PRACTICE_SECONDS = 45
export const POSSESSION_SECONDS = 12
export const WIN_SCORE = 21
export const SPOTS = [
  { x: -3.1, z: -3.5 }, { x: -2.75, z: -0.8 }, { x: 0, z: 1.02 },
  { x: 2.75, z: -0.8 }, { x: 3.1, z: -3.5 },
] as const
export const SPOT_SHOTS = 2
export const PLAY_STYLES = ['sniper', 'power', 'handle', 'guard', 'kobe', 'young'] as const
export type PlayStyle = typeof PLAY_STYLES[number]
export type DefenseSkill = 'elbow' | 'steal'
export type DriveMove = 'dash' | 'cross' | 'between' | 'behind'
export type Finish = 'scoop' | 'floater' | 'clutch' | 'reverse' | 'power' | 'tomahawk' | 'reach'

const MOVE_SECONDS = { dash: DASH_SECONDS, cross: 0.34, between: 0.36, behind: 0.40 }
export const moveDuration = (move: DriveMove, p?: CourtPlayer) => MOVE_SECONDS[move] *
  (!p?.special ? p?.style === 'handle' && move !== 'dash' ? 0.81 : 1 : p.style === 'handle' ? 0.68 : p.style === 'young' ? 0.73 : 0.9)
export function shotTime(p: CourtPlayer) {
  if (p.style === 'sniper') return p.special ? 740 : 860
  if (p.style === 'kobe') return p.special ? 840 : 950
  return p.special ? p.style === 'young' ? 815 : 990 : SHOT_MS
}
export const finishTempo = (p: CourtPlayer) => p.special && p.style === 'handle' ? 1.32 : 1
export const jumpBoost = (p: CourtPlayer) => !p.special ? 0 : p.style === 'guard' ? 0.72 : p.style === 'power' ? 0.53 : 0.16
export const blockLiftBonus = (p: CourtPlayer) => jumpBoost(p) + (p.style === 'guard' ? 0.07 : 0)
export const slamLift = (p: CourtPlayer, t: number) => p.special ?
  (p.style === 'power' ? 0.82 : 0.54) * Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 0.09) / 0.39))) ** 2 : 0
// 保留原来的近筐动作接口，球员的实际终结方式由位置和球风决定。
export const dunkRange = (style: PlayStyle) => style === 'power' ? 2.65 : 2.7

type Point = { x: number; z: number }
export type CourtPlayer = Point & {
  dir: number; moving: boolean; charging: boolean; blockLeft: number; cooldown: number
  interceptLeft: number; interceptCooldown: number
  taunt?: number; tauntCD?: number; fall?: number; balance?: number
  slide?: number; closeout?: number; lastCut?: number; stealDuration?: number
  jumper?: 'fade' | 'pullup'
  dashLeft: number; dashCooldown: number; dashX: number; dashZ: number
  special?: boolean
  style: PlayStyle; hand: -1 | 1; move: DriveMove; chain: number; chainLeft: number
}
export type PracticeMode = 'timed' | 'free' | 'spots'
export type Ball = { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; made: boolean; dunk?: boolean; finish?: Finish }
export type ShotFeedback = 'green' | 'early' | 'late'
export type Court = {
  target: number
  mode: PracticeMode | 'duel'
  players: [CourtPlayer, CourtPlayer]
  turn: 0 | 1
  scores: [number, number]
  attempts: number
  makes: number
  streak: number
  bestStreak: number
  points: 1 | 2 | 3
  seconds: number
  ball: Ball | null
  shot: ShotFeedback | null
  result: 'made' | 'missed' | 'blocked' | 'clock' | null
  interception?: { kind: DefenseSkill; side: 0 | 1; seq: number; left: number }
  finished: boolean
  winner: 0 | 1 | null
}
export type PowerChange = { points: number; delta: number }
export type Match = {
  powerChange?: [PowerChange, PowerChange] | 'boost'
  id: string
  a: string
  b: string
  status: 'pending' | 'playing' | 'done'
  court: Court
  ready: boolean
  /** Only the two participants receive the other player's last live steering input. */
  opponentMotion?: Point
  /** Own dribble accepted by the server, waiting for the current move to finish. */
  queuedMove?: DriveMove
  /** Last input number for this participant on reconnect or out-of-order delivery. */
  motionSeq?: number
  reason?: 'score' | 'left' | 'offline' | 'declined' | 'expired'
}

const GRAVITY = 12
const SIDELINE = 3.65
const BASELINE = -4.65
const BACKCOURT = 2.3
const PLAYER_GAP = 0.65
const EPSILON = 1e-6
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const other = (side: 0 | 1) => side === 0 ? 1 : 0

export function facingHoop(p: Point) {
  return Math.atan2(-p.x, HOOP.z - p.z)
}

function positions(offense: 0 | 1): Court['players'] {
  const player = (x: number, z: number): CourtPlayer => ({
    x, z, dir: facingHoop({ x, z }), moving: false, charging: false, blockLeft: 0, cooldown: 0,
    slide: 0, interceptLeft: 0, interceptCooldown: 0,
    dashLeft: 0, dashCooldown: 0, dashX: 0, dashZ: 0,
    style: 'handle', hand: -1, move: 'dash', chain: 0, chainLeft: 0,
  })
  const a = player(0.2, 0.3)
  const b = player(-0.8, -2.5)
  b.dir = Math.atan2(a.x - b.x, a.z - b.z)
  return offense === 0 ? [a, b] : [b, a]
}

export function spotIndex(court: Court) {
  // 换点发生在球落地后，不能让最后一球在空中时就切镜头。
  const settled = court.attempts - (court.ball ? 1 : 0)
  return clamp(Math.floor(settled / SPOT_SHOTS), 0, SPOTS.length - 1)
}

function moveToSpot(court: Court) {
  const spot = SPOTS[spotIndex(court)]
  Object.assign(court.players[0], spot, { dir: facingHoop(spot) })
}

export function rollTarget(r = Math.random()) {
  // 中间三档占 84%，两端各占 8%。假投不会刷新目标。
  return r < 0.08 ? 0.51 : r < 0.30 ? 0.55 : r < 0.70 ? 0.59 : r < 0.92 ? 0.63 : 0.67
}
export const shotCenter = (c: Court, side: 0 | 1) =>
  c.players[side].style === 'kobe' ? c.target ?? SHOT_CENTER : SHOT_CENTER

export const TAUNT_TIME = 1.36
export const FALL_TIME = 0.85
export const celebrations = {
  power: '霸王步', sniper: '晚安', handle: '抚心致意', guard: '振臂握拳', young: '三分眼镜', kobe: '亮球衣',
}
export function canTaunt(c: Court, i: 0 | 1) {
  const p = c.players[i]
  return c.mode === 'duel' && canShoot(c, i) && !p.charging && !p.tauntCD && !p.chainLeft
}
export function tryTaunt(c: Court, i: 0 | 1) {
  if (!canTaunt(c, i)) return false
  Object.assign(c.players[i], { taunt: TAUNT_TIME, tauntCD: 4, moving: false })
  return true
}

const pace = { handle: 1.085, sniper: 1.05, power: 1.045, kobe: 1.06, young: 1.025, guard: 1 }
export function moveSpeed(p: CourtPlayer, defending: boolean) {
  const boost = !p.special ? 1 : p.style === 'guard' ? 1.32 : p.style === 'young' || p.style === 'handle' ? 1.25 : 1.15
  return (defending ? 4.90 : 3.5) * pace[p.style] * boost
}

export function newCourt(solo: boolean, practice: PracticeMode = 'timed'): Court {
  const court: Court = {
    target: rollTarget(), mode: solo ? practice : 'duel', players: positions(0), turn: 0, scores: [0, 0],
    attempts: 0, makes: 0, streak: 0, bestStreak: 0, points: 1,
    seconds: !solo ? POSSESSION_SECONDS : practice === 'timed' ? PRACTICE_SECONDS : 0,
    ball: null, shot: null, result: null,
    finished: false, winner: null,
  }
  if (court.mode === 'spots') moveToSpot(court)
  return court
}

// 摇杆移动与网络位置校正共用同一套场地边界和碰撞约束。
export function courtStep(court: Court, side: 0 | 1, offsetX: number, offsetZ: number, solo: boolean) {
  const p = court.players[side]
  let x = clamp(p.x + offsetX, -SIDELINE, SIDELINE)
  let z = clamp(p.z + offsetZ, BASELINE, BACKCOURT)
  if (!solo) {
    const opponent = court.players[other(side)]
    // 整段检测防止低帧率穿人，贴身时只挡住朝向对手的位移，保留切向滑步。
    const rx = p.x - opponent.x
    const rz = p.z - opponent.z
    const dx = x - p.x
    const dz = z - p.z
    const toward = -(rx * dx + rz * dz)
    if (toward > 0) {
      const t = Math.min(1, toward / (dx * dx + dz * dz))
      if ((rx + dx * t) ** 2 + (rz + dz * t) ** 2 < PLAYER_GAP ** 2) {
        // 防守方先走完到接触面的剩余距离，再沿切线滑动。否则客户端和
        // 服务端步长不同，整步丢弃会把贴身位置算在不同的地方。
        const gap = Math.hypot(rx, rz)
        const room = side !== court.turn ? Math.max(0, gap - PLAYER_GAP) * gap : 0
        const normal = Math.max(0, toward - room) / (rx * rx + rz * rz)
        x = clamp(x + rx * normal, -SIDELINE, SIDELINE)
        z = clamp(z + rz * normal, BASELINE, BACKCOURT)
        // 靠墙时边界可能截掉一部分切向位移，不能因此把两个人挤进彼此。
        if ((x - p.x) * rx + (z - p.z) * rz < -room - EPSILON) {
          x = p.x
          z = p.z
        }
      }
    }
  }
  return { x, z }
}

export function moveOnCourt(court: Court, side: 0 | 1, input: Point, dt: number, solo: boolean) {
  const p = court.players[side]
  if (p.fall || p.taunt) return
  if (p.dashLeft > 0 || (side === court.turn && court.ball?.finish)) return
  const opponent = court.players[other(side)]
  const defending = !solo && side !== court.turn
  const length = Math.hypot(input.x, input.z)
  p.moving = !court.finished && !p.charging && !p.blockLeft && !p.interceptLeft && court.mode !== 'spots' && length > 0.08
  if (!p.moving) {
    if (defending) {
      p.dir = Math.atan2(opponent.x - p.x, opponent.z - p.z)
      if (p.slide) p.slide *= Math.exp(-dt * 12)
      if (!p.blockLeft && p.closeout) p.closeout = undefined
    }
    return
  }
  const speed = moveSpeed(p, defending)
  const scale = speed * dt / Math.max(1, length)
  const { x, z } = courtStep(court, side, input.x * scale, input.z * scale, solo)
  p.moving = (x - p.x) ** 2 + (z - p.z) ** 2 > EPSILON ** 2
  if (defending) {
    // 晃倒看实际横移，推着边线或对手原地不动时没有新增惯性。
    const dir = facingHoop(opponent)
    const lateral = p.moving ? ((z - p.z) * Math.sin(dir) - (x - p.x) * Math.cos(dir)) / (speed * dt) : 0
    const slide = p.slide ?? 0
    p.slide = slide + (lateral - slide) * (1 - Math.exp(-dt * 12))
    // 仅记录真正向持球人跑动的分量，退防、横移和原地起跳不前冲。
    const toward = Math.hypot(opponent.x - p.x, opponent.z - p.z) - Math.hypot(opponent.x - x, opponent.z - z)
    p.closeout = toward > EPSILON ? Math.min(1, toward / (speed * dt)) : undefined
  }
  if (p.moving) {
    p.x = x
    p.z = z
  }
  p.dir = side === court.turn ? facingHoop(p) : Math.atan2(opponent.x - p.x, opponent.z - p.z)
}

export function canShoot(court: Court, side: 0 | 1) {
  return !court.players[side].taunt && !court.finished && court.turn === side && !court.ball && !court.players[side].dashLeft && !court.players[side].interceptLeft &&
    (court.seconds > 0 || court.mode === 'free' || court.mode === 'spots')
}

export function canQueueShot(c: Court, side: 0 | 1) {
  const p = c.players[side]
  return !c.finished && !c.ball && c.turn === side && p.dashLeft > 0 && p.dashLeft <= 0.15
}

export function canDash(court: Court, side: 0 | 1) {
  const p = court.players[side]
  return court.mode !== 'spots' && canShoot(court, side) && !p.charging && p.dashCooldown <= 0
}

// Both sides may buffer ONE follow-up. It still waits for the full cooldown.
export function inputWindow(p: CourtPlayer) {
  return p.dashLeft > 0 && p.move !== 'dash' ? 0.32 : 0.19
}

// 沿整段冲刺路径找最先碰到的边界或防守人。即使低帧率下一次推进完整段，也不能穿人。
function dashRange(court: Court, x: number, z: number) {
  const p = court.players[court.turn]
  let range = DASH_DISTANCE
  if (x !== 0) range = Math.min(range, ((x > 0 ? SIDELINE : -SIDELINE) - p.x) / x)
  if (z !== 0) range = Math.min(range, ((z > 0 ? BACKCOURT : BASELINE) - p.z) / z)
  if (court.mode === 'duel') {
    const defender = court.players[other(court.turn)]
    const dx = defender.x - p.x
    const dz = defender.z - p.z
    const along = dx * x + dz * z
    const across = dx * z - dz * x
    if (along > 0 && Math.abs(across) < PLAYER_GAP) {
      range = Math.min(range, along - Math.sqrt(PLAYER_GAP ** 2 - across ** 2) - EPSILON)
    }
  }
  return Math.max(0, range)
}

// Fraction of duration, lateral metres, forward metres. The frozen take-off basis
// keeps the dribble path identical on high-refresh phones and server catch-up ticks.
const CUT_PATHS = {
  cross: [[0, 0, 0], [0.36, 1.04, 0.17], [0.80, 1.30, 1.47], [1, 1.25, 1.95]],
  wideCross: [[0, 0, 0], [0.36, 1.30, 0.12], [0.80, 1.87, 1.38], [1, 1.80, 1.95]],
  between: [[0, 0, 0], [0.22, -0.25, 0.08], [0.50, 0.59, 0.35], [1, 0.97, 2.14]],
  behind: [[0, 0, 0], [0.24, 0.28, -0.41], [0.68, 1.72, -0.26], [1, 1.95, 0.79]],
} as const

export function isYoungRival(court: Court, side: 0 | 1) {
  return court.mode === 'duel' && court.players[side].style === 'young' && court.players[other(side)].style === 'kobe'
}

export function tryDash(court: Court, side: 0 | 1, input: Point, move: DriveMove = 'dash') {
  if (!canDash(court, side)) return false
  const p = court.players[side]
  const defender = court.players[other(side)]
  const length = Math.hypot(input.x, input.z)
  const distance = Math.max(EPSILON, Math.hypot(HOOP.x - p.x, HOOP.z - p.z))
  const fx = (HOOP.x - p.x) / distance
  const fz = (HOOP.z - p.z) / distance
  let x = 0
  let z = 0
  if (move !== 'dash') {
    const aim = input.z * fx - input.x * fz
    const pressure = (defender.z - p.z) * fx - (defender.x - p.x) * fz
    const automatic = court.mode === 'duel' && Math.abs(pressure) > 0.08 ? -pressure : p.hand
    let sideSign = Math.abs(aim) > 0.28 ? Math.sign(aim) : Math.sign(automatic)
    // A neutral stick takes the open side if pinned to a sideline.
    if (Math.abs(aim) <= 0.28 && dashRange(court, -fz * sideSign, fx * sideSign) < 0.8) sideSign *= -1
    // 只有主动选边、近身且防守者已向反方向滑步时才失衡。守住中路或提前跟对均可化解。
    const reverse = p.chainLeft > 0 && p.lastCut === -sideSign
    const wrong = -(defender.slide ?? 0) * sideSign
    const threshold = (move === 'cross' ? 0.69 : move === 'between' ? 0.76 : 0.81) - (reverse ? 0.21 : 0)
    const front = (defender.x - p.x) * fx + (defender.z - p.z) * fz
    if (court.mode === 'duel' && Math.abs(aim) > 0.38 && wrong > threshold &&
        front > 0 && Math.hypot(front, pressure) < 1.85 && !defender.balance && !defender.blockLeft &&
        dashRange(court, -fz * sideSign, fx * sideSign) > 0.7) {
      Object.assign(defender, { fall: FALL_TIME, balance: 3, moving: false, slide: 0 })
    }
    p.lastCut = sideSign
    p.hand = sideSign === 1 ? -1 : 1
    x = fx
    z = fz
  } else if (length > 0.08) {
    x = input.x / length
    z = input.z / length
    if (Math.abs(fx) > 0.05 && ((z < 0 && Math.abs(x) < 0.12) || x * fx + z * fz > 0.974)) {
      x = fx
      z = fz
    }
  } else {
    // 空摇杆优先横切到防守人的另一侧。被挤到边线时，沿有空位的方向突破。
    x = court.mode === 'duel' && defender.x !== p.x
      ? Math.sign(p.x - defender.x)
      : p.x > 0 ? -1 : 1
    if (dashRange(court, x, 0) < 0.55) {
      if (dashRange(court, -x, 0) >= 0.55) x = -x
      else {
        x = 0
        z = dashRange(court, 0, -1) >= 0.55 ? -1 : 1
      }
    }
  }
  if (move === 'dash' && dashRange(court, x, z) < 0.08) {
    // 已贴身卡住时允许向篮筐强起，碰撞仍限制位移。
    if (p.style !== 'power' || court.mode !== 'duel' || distance > 3.2 ||
        x * fx + z * fz < 0.8 || Math.hypot(defender.x - p.x, defender.z - p.z) > 0.75) return false
  }
  p.move = move
  p.dashX = x
  p.dashZ = z
  p.dashLeft = moveDuration(move, p)
  p.chain++
  p.chainLeft = p.dashLeft + 0.82
  const handles = p.style === 'handle' || isYoungRival(court, side)
  p.dashCooldown = move === 'dash' ? DASH_COOLDOWN :
    p.chain >= (handles ? 3 : 2) ? 1.65 : p.dashLeft + (handles ? 0.04 : 0.11)
  if (p.special) p.dashCooldown = Math.max(p.dashLeft, p.dashCooldown * 0.82)
  p.moving = true
  return true
}

function advanceCut(court: Court, p: CourtPlayer, move: Exclude<DriveMove, 'dash'>, from: number, to: number) {
  const wide = move === 'cross' && p.style === 'young'
  const path = CUT_PATHS[wide ? 'wideCross' : move]
  const width = p.special && p.style === 'young' ? wide ? 1.3 : 1.43 : 1
  for (let i = 1; i < path.length; i++) {
    const [start, sx, sz] = path[i - 1]
    const [end, ex, ez] = path[i]
    const portion = (Math.min(to, end) - Math.max(from, start)) / (end - start)
    if (portion <= 0) continue
    const lateral = (ex - sx) * -p.hand * width
    const forward = ez - sz
    const length = Math.hypot(lateral, forward)
    const x = (p.dashX * forward - p.dashZ * lateral) / length
    const z = (p.dashZ * forward + p.dashX * lateral) / length
    // Sweep each straight segment separately: a foot plant can be stopped, but
    // the following change of direction can still turn away from that contact.
    const travel = Math.min(length * portion, dashRange(court, x, z))
    p.x = clamp(p.x + x * travel, -SIDELINE, SIDELINE)
    p.z = clamp(p.z + z * travel, BASELINE, BACKCOURT)
  }
}

function advanceDash(court: Court, dt: number) {
  const p = court.players[court.turn]
  p.dashCooldown = p.dashCooldown <= dt + EPSILON ? 0 : p.dashCooldown - dt
  p.chainLeft = Math.max(0, p.chainLeft - dt)
  if (p.chainLeft <= EPSILON) p.chain = 0
  if (!p.dashLeft) return
  const duration = moveDuration(p.move, p)
  const t0 = 1 - p.dashLeft / duration
  const t1 = Math.min(1, t0 + dt / duration)
  if (p.move === 'dash') {
    const distance = DASH_DISTANCE * (t1 - t0) * (1.45 - 0.45 * (t0 + t1))
    const range = dashRange(court, p.dashX, p.dashZ)
    p.x = clamp(p.x + p.dashX * Math.min(distance, range), -SIDELINE, SIDELINE)
    p.z = clamp(p.z + p.dashZ * Math.min(distance, range), BASELINE, BACKCOURT)
    if (range <= distance) p.dashLeft = 0
  } else advanceCut(court, p, p.move, t0, t1)
  p.dir = facingHoop(p)
  p.dashLeft = p.dashLeft <= dt + EPSILON ? 0 : p.dashLeft - dt
  p.moving = p.dashLeft > 0
}

export function canBlock(court: Court, side: 0 | 1) {
  const b = court.ball
  const gather = b?.finish && b.age < finishRelease(b.finish) / finishTempo(court.players[court.turn]) - 0.18 - EPSILON && court.result !== 'blocked'
  const released = b && !b.finish && b.age <= 0.05 && b.vy > 0 && !court.result
  return !court.players[side].fall && court.mode === 'duel' && !court.finished && court.turn !== side &&
    ((!b && court.seconds > 0) || !!gather || !!released) && court.players[side].cooldown <= 0
}

export function tryBlock(court: Court, side: 0 | 1) {
  if (!canBlock(court, side)) return false
  const p = court.players[side]
  // 出手附近的两端指令会乱序，最多对齐到离手时刻，不回拨球路或缩短冷却。
  p.blockLeft = BLOCK_SECONDS - (court.ball && !court.ball.finish ? court.ball.age : 0)
  p.cooldown = (p.style === 'guard' ? 1.48 : BLOCK_COOLDOWN) * (p.special ? 0.74 : 1)
  if (!p.moving) p.closeout = undefined
  p.moving = false
  return true
}

// 起跳头 180ms 保留最多 45cm 的冲防惯性。按抛物线减速，保留球员间距。
function advanceCloseout(defender: CourtPlayer, attacker: CourtPlayer, dt: number, elapsed = 0) {
  const duration = 0.18
  const remaining = defender.blockLeft - elapsed - (BLOCK_SECONDS - duration)
  if (!defender.closeout || remaining <= 0) return
  const end = Math.max(0, remaining - dt)
  const travel = 0.45 * defender.closeout * (remaining ** 2 - end ** 2) / duration ** 2
  const dx = attacker.x - defender.x, dz = attacker.z - defender.z
  const gap = Math.hypot(dx, dz)
  if (gap > PLAYER_GAP) {
    const scale = Math.min(travel, gap - PLAYER_GAP) / gap
    defender.x += dx * scale
    defender.z += dz * scale
  }
  if (!end) defender.closeout = undefined
}

export function defenseSkill(court: Court, side: 0 | 1): DefenseSkill | null {
  if (court.mode !== 'duel' || court.finished || side === court.turn) return null
  if (court.players[side].style === 'kobe') return 'elbow'
  return 'steal'
}

function readyIntercept(court: Court, side: 0 | 1) {
  const kind = defenseSkill(court, side)
  const defender = court.players[side]
  if (!kind || defender.fall || court.ball || court.seconds <= 0 || defender.blockLeft || defender.interceptCooldown) return null
  const attacker = court.players[court.turn]
  const dx = defender.x - attacker.x, dz = defender.z - attacker.z
  const distance = Math.hypot(dx, dz)
  const rival = isYoungRival(court, side)
  const range = rival ? INTERCEPT_RANGE.rival : INTERCEPT_RANGE[kind]
  if (attacker.taunt) return distance <= range + 0.26 ? kind : null
  if (rival) return distance <= range + EPSILON ? kind : null
  // 追身时只给科比、姚明较短的掏球距离，收球与换手保护仍生效。
  const behind = dx * Math.sin(attacker.dir) + dz * Math.cos(attacker.dir) <= EPSILON
  if (behind && defender.style !== 'kobe' && defender.style !== 'guard') return null
  if (attacker.dashLeft > 0 && (attacker.move === 'between' || attacker.move === 'behind')) return null
  const frontReach = attacker.charging ? kind === 'elbow' ? 0.84 : 0.76 : range
  const reach = frontReach * (behind ? 0.84 : 1) * (kind === 'elbow' && defender.special ? 1.55 : 1)
  return distance <= reach + EPSILON ? kind : null
}

export function canIntercept(court: Court, side: 0 | 1) {
  return readyIntercept(court, side) !== null
}

export function tryIntercept(court: Court, side: 0 | 1) {
  const kind = readyIntercept(court, side)
  if (!kind) return false
  // 原地换球权，清掉上回合的蓄力与突破，留出短暂护球时间避免双方连续点按反抢。
  const previous = court.players
  court.players = positions(side)
  for (const i of [0, 1] as const) {
    const { x, z, style, hand } = previous[i]
    const opponent = previous[other(i)]
    Object.assign(court.players[i], {
      x, z, style, hand, special: previous[i].special, interceptCooldown: INTERCEPT_COOLDOWN,
      dir: i === side ? facingHoop(previous[i]) : Math.atan2(opponent.x - x, opponent.z - z),
    })
  }
  const duration = kind === 'elbow' ? 0.32 : isYoungRival(court, side) ? 0.30 : INTERCEPT_SECONDS
  court.target = rollTarget()
  court.players[side].stealDuration = duration
  court.players[side].interceptLeft = duration
  court.interception = { kind, side, left: 1.05, seq: (court.interception?.seq ?? 0) + 1 }
  court.turn = side
  court.seconds = POSSESSION_SECONDS
  court.shot = null
  court.result = null
  return true
}

export function shotValue(p: Point): 2 | 3 {
  return Math.hypot(p.x - HOOP.x, p.z - HOOP.z) > TWO_POINT_RADIUS + EPSILON ? 3 : 2
}

export function chargeShot(court: Court, side: 0 | 1) {
  const p = court.players[side]
  if (p.charging || !canShoot(court, side)) return false
  // 在收球的第一帧锁定脚步。蓄力时连招窗口即便结束，也不要换动作。
  p.jumper = p.style === 'kobe' || (p.chainLeft > 0 && p.move === 'behind') ? 'fade' :
    p.moving || p.chainLeft > 0 ? 'pullup' : undefined
  p.charging = true
  p.moving = false
  p.dir = facingHoop(p)
  return true
}

export function cancelShot(court: Court, side: 0 | 1) {
  court.players[side].charging = false
  court.players[side].jumper = undefined
}

export function timingWindow(court: Court, side: 0 | 1, solo: boolean) {
  const p = court.players[side]
  const defender = court.players[other(side)]
  const dx = defender.x - p.x
  const dz = defender.z - p.z
  const covered = !solo && !defender.fall && dx * dx + dz * dz < 1.45 ** 2 &&
    dx * (HOOP.x - p.x) + dz * (HOOP.z - p.z) > 0
  const distance = Math.hypot(p.x - HOOP.x, p.z - HOOP.z)
  const scale = clamp(1 + (6 - distance) * 0.09, 0.74, 1.35)
  const longRange = p.style === 'sniper' && shotValue(p) === 3
  const bonus = p.style === 'kobe' ? 1.25 : longRange || isYoungRival(court, side) ? 1.35 : 1
  return SHOT_WINDOW * scale * bonus *
    (p.special ? p.style === 'sniper' ? 1.85 : 1.3 : 1) *
    (covered ? p.special && p.style === 'kobe' ? 0.94 : 0.52 : 1)
}

export function ballInHand(player: CourtPlayer) {
  const local = !player.charging ? DRIBBLE_BALL : player.style === 'kobe' ? KOBE_READY_BALL : READY_BALL
  const lateral = player.charging ? local.x : player.hand * Math.abs(local.x)
  const sin = Math.sin(player.dir)
  const cos = Math.cos(player.dir)
  return {
    x: player.x + sin * local.z + cos * lateral,
    y: local.y,
    z: player.z + cos * local.z - sin * lateral,
  }
}

export function releaseShot(court: Court, side: 0 | 1, heldMs: number, solo: boolean) {
  const p = court.players[side]
  if (!p.charging || !canShoot(court, side)) {
    cancelShot(court, side)
    return
  }
  p.dir = facingHoop(p)
  const start = ballInHand(p)
  const error = clamp(heldMs / shotTime(p), 0, 1.3) - shotCenter(court, side)
  const window = timingWindow(court, side, solo)
  court.shot = Math.abs(error) <= window ? 'green' : error < 0 ? 'early' : 'late'
  // 早松手会偏短，迟松手会偏长。球仍按实际轨迹碰撞，压线球可能弹进。
  const miss = clamp((Math.abs(error) - window) * 2.75, 0, 1.5) * Math.sign(error)
  const aimX = HOOP.x + (Math.sin(p.dir) - Math.cos(p.dir) * 0.38) * miss
  const aimZ = HOOP.z + (Math.cos(p.dir) + Math.sin(p.dir) * 0.38) * miss
  const flight = clamp(0.76 + Math.hypot(aimX - start.x, aimZ - start.z) * 0.052, 0.84, 1.22) * (p.special && p.style === 'sniper' ? 1.17 : 1)
  court.points = solo ? 1 : shotValue(p)
  court.ball = {
    ...start, vx: (aimX - start.x) / flight,
    vy: (HOOP.y - start.y) / flight + GRAVITY * flight / 2,
    vz: (aimZ - start.z) / flight, age: 0, made: false,
  }
  p.charging = false
  if (solo) court.target = rollTarget()
  court.attempts++
  court.result = null
}

export function finishFor(court: Court, side: 0 | 1): Finish | null {
  const p = court.players[side]
  if (court.finished || court.turn !== side || court.ball || p.taunt || p.charging || p.interceptLeft ||
      court.mode === 'spots' || (court.mode !== 'free' && court.seconds <= 0) ||
      p.dashLeft > moveDuration(p.move, p) / 3) return null
  const distance = Math.hypot(p.x - HOOP.x, p.z - HOOP.z)
  if (p.style === 'power' && court.mode === 'duel' && p.chainLeft && p.move === 'dash' &&
      p.dashX * (HOOP.x - p.x) + p.dashZ * (HOOP.z - p.z) > distance * 0.5) {
    const d = court.players[other(side)]
    if (Math.hypot(d.x - p.x, d.z - p.z) <= 1.28 && !d.fall &&
        (d.x - p.x) * (HOOP.x - p.x) + (d.z - p.z) * (HOOP.z - p.z) > 0) {
      if (distance <= 2.93) return 'tomahawk'
      if (distance <= 3.20 && !p.special) return 'reach'
    }
  }
  if (distance > (p.special && p.style === 'power' ? 3.85 : dunkRange(p.style)) + EPSILON) return null
  const wing = Math.abs(p.x - HOOP.x) > distance * 0.5
  switch (p.style) {
    case 'sniper': return distance > 1.94 ? 'floater' : 'scoop'
    case 'handle': return wing ? 'reverse' : 'clutch'
    case 'power': return wing ? 'tomahawk' : 'power'
    case 'guard': return wing || distance > 2.05 ? 'reach' : 'tomahawk'
    case 'kobe':
    case 'young': return wing ? 'reverse' : 'scoop'
  }
}

export function canDunk(court: Court, side: 0 | 1) {
  return finishFor(court, side) !== null
}

export function tryDunk(court: Court, side: 0 | 1) {
  const finish = finishFor(court, side)
  if (!finish) return false
  const p = court.players[side]
  p.dashLeft = 0
  p.moving = false
  p.dir = facingHoop(p)
  court.ball = { ...ballInHand(p), vx: 0, vy: 0, vz: 0, age: 0, made: false, finish,
    dunk: finish === 'power' || finish === 'tomahawk' }
  court.points = court.mode === 'duel' ? 2 : 1
  court.attempts++
  court.shot = null
  court.result = null
  return true
}

// 释放时间、离手高度、离手横向/前向位移、自由飞行时间。长度单位米，时间单位秒。
const finishes = {
  scoop:    { release: 0.44, height: 2.23, lateral: 0.41, forward: 0.42, flight: 0.65 },
  floater:  { release: 0.36, height: 2.45, lateral: 0.32, forward: 0.35, flight: 0.79 },
  clutch:   { release: 0.62, height: 2.38, lateral: 0.41, forward: 0.42, flight: 0.62 },
  reverse:  { release: 0.68, height: 2.38, lateral: 0.52, forward: 0.42, flight: 0.64 },
  reach:    { release: 0.48, height: 2.57, lateral: 0.41, forward: 0.47, flight: 0.57 },
  power:    { release: 0.48, height: 2.92, lateral: 0, forward: 0.615, flight: 0 },
  tomahawk: { release: 0.48, height: 2.92, lateral: 0, forward: 0.615, flight: 0 },
} as const

export const finishRelease = (kind: Finish) => finishes[kind].release
const changesHands = (kind: Finish) => kind === 'clutch' || kind === 'reverse'
export const finishHand = (kind: Finish, p: CourtPlayer) => changesHands(kind) ? -p.hand : p.hand

function ease(age: number, start: number, end: number) {
  const t = clamp((age - start) / (end - start), 0, 1)
  return t * t * (3 - 2 * t)
}

export const dunkReach = (age: number) => ease(age, 0.14, finishes.power.release)
export const finishReach = (kind: Finish, age: number) => finishes[kind].flight ?
  ease(age, 0.035, finishRelease(kind)) : dunkReach(age)

// 预留出手空间，使上篮球从篮圈前方升起，扣篮则越过前沿后再下压。
export function finishTravel(kind: Finish, distance: number) {
  return distance - (kind === 'floater' ? 1.42 : finishes[kind].flight ? 0.95 : 0.615)
}

function releaseSpeed(kind: Finish) {
  const { height, flight } = finishes[kind]
  return flight ? (HOOP.y - height) / flight + GRAVITY * flight / 2 : -5.6
}

// 与骨骼动画共用的局部运球轨迹：x 沿肩线，z 从移动中的身体向前，y 为离地高度。
export function finishCarry(kind: Finish, age: number, p: CourtPlayer) {
  const { release, height, lateral, forward, flight } = finishes[kind]
  const t = clamp(age, 0, release)
  const start = p.hand * Math.abs(DRIBBLE_BALL.x)
  if (!flight) {
    const reach = dunkReach(t)
    const swing = kind === 'tomahawk' ? Math.sin(Math.PI * reach) : 0
    const x = start * (1 - reach) + p.hand * 0.15 * swing
    const z = DRIBBLE_BALL.z + (forward - DRIBBLE_BALL.z) * reach - 0.18 * swing
    let y: number
    if (t < 0.09) y = DRIBBLE_BALL.y - 0.18 * Math.sin(t / 0.09 * Math.PI / 2)
    else if (t <= 0.455) y = 2.99 - 2.27 * ((0.455 - t) / 0.365) ** 2.25
    else y = 2.99 - 0.07 * ((t - 0.455) / 0.025) ** 2
    return { x, y: y + slamLift(p, t), z }
  }

  // 拉杆先挑球诱导封盖，收回胸前，在身体另一侧二次伸臂。
  const clutch = changesHands(kind)
  const u = t / release
  const swap = clutch ? ease(u, 0.48, 0.84) : ease(u, 0.24, 0.94)
  const x = start + (finishHand(kind, p) * lateral - start) * swap
  const z = DRIBBLE_BALL.z + (forward - DRIBBLE_BALL.z) * ease(u, 0.04, 0.5) +
    (clutch ? 0.12 * Math.sin(Math.PI * swap) : 0)
  const dip = DRIBBLE_BALL.y - 0.13
  const riseAt = clutch ? 0.70 * release : 0.08
  let y: number
  if (t < 0.08) y = DRIBBLE_BALL.y - 0.13 * ease(t, 0, 0.08)
  else if (t < riseAt) y = dip + (2.3 - dip) * ease(t, 0.08, release * 0.45) - 0.75 * ease(u, 0.45, 0.70)
  else {
    // Hermite 末端速度等于自由抛物线初速，离手时不突然停顿。
    const from = clutch ? 1.55 : dip
    const s = (t - riseAt) / (release - riseAt)
    y = from + (height - from) * s * s * (3 - 2 * s) + releaseSpeed(kind) * (release - riseAt) * s * s * (s - 1)
  }
  return { x, y, z }
}

function gatherFinish(b: Ball, kind: Finish, attacker: CourtPlayer, dt: number) {
  b.age += dt
  const distance = Math.hypot(attacker.x - HOOP.x, attacker.z - HOOP.z)
  const { x, y, z } = finishCarry(kind, b.age * finishTempo(attacker), attacker)
  const forward = z + finishTravel(kind, distance) * finishReach(kind, b.age * finishTempo(attacker))
  const sin = Math.sin(attacker.dir), cos = Math.cos(attacker.dir)
  b.x = attacker.x + forward * sin + x * cos
  b.z = attacker.z + forward * cos - x * sin
  b.vy = (y - b.y) / dt
  b.y = y
  if (b.age >= finishRelease(kind) / finishTempo(attacker) - EPSILON) {
    b.vy = releaseSpeed(kind)
    const { flight } = finishes[kind]
    if (flight) {
      b.vx = (HOOP.x - b.x) / flight
      b.vz = (HOOP.z - b.z) / flight
    }
  }
}

function reflect(ball: Ball, x: number, y: number, z: number, amount: number) {
  const speed = ball.vx * x + ball.vy * y + ball.vz * z
  if (speed >= 0) return
  ball.vx -= (1 + amount) * speed * x
  ball.vy -= (1 + amount) * speed * y
  ball.vz -= (1 + amount) * speed * z
}

// 掌心必须在球的上升路径内，提前跳或站在身后都无法拦截。
function contest(b: Ball, defender: CourtPlayer, elapsed: number, attacker: CourtPlayer) {
  const left = defender.blockLeft - elapsed
  if (left <= 0 || left >= BLOCK_SECONDS - 0.04 || b.vy <= 0) return false
  if (b.dunk && (b.age < 0.18 || b.age > 0.37)) return false
  if (b.finish && !b.dunk && (b.y < 1.7 || (changesHands(b.finish) && b.age < finishRelease(b.finish) * 0.70 / finishTempo(attacker)))) return false
  const dx = defender.x - b.x
  const dz = defender.z - b.z
  const guard = defender.style === 'guard'
  const radius = ((b.dunk ? 0.68 : 0.66) + (guard ? 0.23 : 0)) *
    (b.dunk && attacker.style === 'power' ? attacker.move === 'dash' && attacker.chainLeft ? 0.69 : 0.8 : 1) *
    (defender.special ? guard ? 1.75 : defender.style === 'kobe' ? 1.5 : 1.12 : 1) *
    (attacker.special && attacker.style === 'kobe' && !b.finish ? 0.52 : 1)
  if (dx * dx + dz * dz > radius ** 2) return false
  if (b.finish) {
    const inFront = (defender.x - attacker.x) * Math.sin(attacker.dir) +
      (defender.z - attacker.z) * Math.cos(attacker.dir)
    if (inFront <= 0.3) return false
  } else if (dx * b.vx + dz * b.vz < 0) return false
  const reach = 2.03 + (guard ? 0.12 : 0) + (0.62 + blockLiftBonus(defender)) * Math.sin(left / BLOCK_SECONDS * Math.PI)
  if (b.y - BALL_RADIUS > reach) return false
  b.vx = b.vx * -0.25 + (dx > 0 ? -1.7 : 1.7)
  b.vy = -2.6
  b.vz = b.finish ? 1.85 : Math.abs(b.vz) * 0.42
  return true
}

function stepBall(b: Ball, dt: number) {
  const oldY = b.y
  const oldX = b.x
  const oldZ = b.z
  b.age += dt
  b.x += b.vx * dt
  b.y += b.vy * dt - GRAVITY * dt * dt / 2
  b.z += b.vz * dt
  b.vy -= GRAVITY * dt

  if (b.z < HOOP.board + BALL_RADIUS && oldZ >= HOOP.board + BALL_RADIUS && Math.abs(b.x) <= 1 &&
      b.y >= 2.52 && b.y <= 3.77) {
    b.z = HOOP.board + BALL_RADIUS
    b.vz *= -0.62
  }

  const dx = b.x - HOOP.x
  const dz = b.z - HOOP.z
  const contact = BALL_RADIUS + HOOP.tube
  const planarSq = dx * dx + dz * dz
  if (!b.made && Math.abs(b.y - HOOP.y) <= contact &&
      planarSq >= (HOOP.radius - contact) ** 2 && planarSq < (HOOP.radius + contact) ** 2) {
    const planar = Math.sqrt(planarSq)
    const offset = 1 - HOOP.radius / planar
    const nx = dx * offset
    const ny = b.y - HOOP.y
    const nz = dz * offset
    const distance = Math.hypot(nx, ny, nz)
    if (distance > 0.00001 && distance < contact) {
      const push = (contact - distance) / distance
      b.x += nx * push
      b.y += ny * push
      b.z += nz * push
      reflect(b, nx / distance, ny / distance, nz / distance, 0.48)
    }
  }

  const cross = oldY > HOOP.y && b.y <= HOOP.y
  if (!b.made && cross && b.vy < 0) {
    const f = (oldY - HOOP.y) / (oldY - b.y)
    const x = oldX + (b.x - oldX) * f - HOOP.x
    const z = oldZ + (b.z - oldZ) * f - HOOP.z
    if (Math.hypot(x, z) <= HOOP.radius - contact + 0.001) {
      b.made = true
      // 篮网兜住球，避免命中后横穿网或在篮板后方弹飞。
      b.vx *= 0.10
      b.vz *= 0.10
      b.vy *= 0.74
    }
  }
  if (b.y < BALL_RADIUS) {
    b.y = BALL_RADIUS
    b.vy = Math.abs(b.vy) * 0.48
    b.vx *= 0.79
    b.vz *= 0.79
  }
}

function nextPossession(court: Court) {
  if (court.scores[court.turn] >= WIN_SCORE) {
    court.finished = true
    court.winner = court.turn
    return
  }
  court.target = rollTarget()
  if (court.result !== 'made') court.turn = other(court.turn)
  const previous = court.players
  court.players = positions(court.turn)
  court.players[0].special = previous[0].special
  court.players[1].special = previous[1].special
  court.players[0].style = previous[0].style
  court.players[1].style = previous[1].style
  court.seconds = POSSESSION_SECONDS
  court.shot = null
}

export function advanceCourt(court: Court, dt: number, solo: boolean) {
  if (court.finished || dt <= 0) return
  for (const p of court.players) {
    if (p.taunt) p.taunt = Math.max(0, p.taunt - dt)
    if (p.tauntCD) p.tauntCD = Math.max(0, p.tauntCD - dt)
    if (p.fall) p.fall = Math.max(0, p.fall - dt)
    if (p.balance) p.balance = Math.max(0, p.balance - dt)
  }
  const event = court.interception
  if (event && court.players[event.side].interceptCooldown > 0) {
    event.left = Math.max(0, event.left - dt)
    for (const player of court.players) {
      player.interceptLeft = player.interceptLeft <= dt + EPSILON ? 0 : player.interceptLeft - dt
      player.interceptCooldown = player.interceptCooldown <= dt + EPSILON ? 0 : player.interceptCooldown - dt
    }
  }
  const attacker = court.players[court.turn]
  if (attacker.dashCooldown > 0 || attacker.chainLeft > 0) {
    advanceDash(court, court.mode === 'free' ? dt : Math.min(dt, court.seconds))
  }
  court.seconds = court.seconds <= dt + EPSILON ? 0 : court.seconds - dt
  const defender = court.players[other(court.turn)]
  if (!court.ball && defender.blockLeft && defender.closeout) advanceCloseout(defender, attacker, dt)
  if (court.ball) {
    const ball = court.ball
    const madeBefore = ball.made
    // 距离篮圈较远时按抛物线推进，靠近篮圈或封盖时再缩小步长。
    const duration = court.result === 'blocked' ? BLOCKED_LIMIT : FLIGHT_LIMIT
    const span = Math.min(dt, duration - ball.age)
    for (let elapsed = 0; elapsed < span;) {
      const release = ball.finish ? finishRelease(ball.finish) / finishTempo(attacker) : 0
      const gather = ball.finish && ball.age < release - EPSILON && court.result !== 'blocked'
      const blocking = !solo && defender.blockLeft > elapsed && ball.age < release + 0.18 && court.result !== 'blocked'
      const nearRim = !ball.made && Math.abs(ball.y - HOOP.y) < 0.52 && ball.z < HOOP.z + 1
      const step = Math.min(span - elapsed, blocking || nearRim ? 1 / 180 : 1 / 36,
        gather ? release - ball.age : Infinity)
      if (gather && ball.finish) gatherFinish(ball, ball.finish, attacker, step)
      else stepBall(ball, step)
      // 补算长帧时球和防守人必须同时推进，避免提前判定为封盖。
      if (defender.closeout) advanceCloseout(defender, attacker, step, elapsed)
      elapsed += step
      if (blocking && contest(ball, defender, elapsed, attacker)) court.result = 'blocked'
    }
    if (!madeBefore && ball.made) {
      court.scores[court.turn] += court.points
      court.makes++
      if (solo) court.bestStreak = Math.max(court.bestStreak, ++court.streak)
      court.result = 'made'
    }
    const expired = ball.age >= (court.result === 'blocked' ? BLOCKED_LIMIT : FLIGHT_LIMIT) - EPSILON
    if (expired || Math.abs(ball.x) > 6 || ball.z < -7.5 || ball.z > 5) {
      court.ball = null
      attacker.jumper = undefined
      if (!ball.made && court.result !== 'blocked') {
        court.result = 'missed'
        court.streak = 0
      }
      if (!solo) nextPossession(court)
      else if (court.mode === 'spots') {
        if (court.attempts >= SPOT_SHOTS * SPOTS.length) court.finished = true
        else moveToSpot(court)
      }
    }
  } else if (!solo && court.seconds <= 0) {
    court.result = 'clock'
    nextPossession(court)
  }
  if (defender.cooldown > 0) {
    defender.cooldown = Math.max(0, defender.cooldown - dt)
    defender.blockLeft = Math.max(0, defender.blockLeft - dt)
  }
  if (court.mode === 'timed' && court.seconds <= 0 && !court.ball) {
    cancelShot(court, 0)
    court.players[0].moving = false
    court.players[0].dashLeft = 0
    court.finished = true
  }
}
