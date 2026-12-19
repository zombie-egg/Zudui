export const HOOP = { x: 0, y: 2.62, z: -5.78, radius: 0.31, tube: 0.032, board: -6.20 }
export const BALL_RADIUS = 0.135
export const READY_BALL = { x: 0, y: 1.96, z: 0.36 }
export const DRIBBLE_BALL = { x: -0.46, y: 0.9, z: 0.25 }
export const TWO_POINT_RADIUS = 6.35
export const BLOCK_SECONDS = 0.62
export const BLOCK_COOLDOWN = 2.2
export const DASH_SECONDS = 0.24
export const DASH_COOLDOWN = 2.5
export const DASH_DISTANCE = 1.8
export const FLIGHT_LIMIT = 1.95
export const BLOCKED_LIMIT = 1
export const SHOT_MS = 1100
export const SHOT_CENTER = 0.63
export const SHOT_WINDOW = 0.12
export const PRACTICE_SECONDS = 45
export const POSSESSION_SECONDS = 12
export const WIN_SCORE = 7
export const SPOTS = [
  { x: -3.1, z: -3.5 }, { x: -2.75, z: -0.8 }, { x: 0, z: 1.02 },
  { x: 2.75, z: -0.8 }, { x: 3.1, z: -3.5 },
] as const
export const SPOT_SHOTS = 2

type Point = { x: number; z: number }
export type CourtPlayer = Point & {
  dir: number; moving: boolean; charging: boolean; blockLeft: number; cooldown: number
  dashLeft: number; dashCooldown: number; dashX: number; dashZ: number
}
export type PracticeMode = 'timed' | 'free' | 'spots'
export type Ball = { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; made: boolean }
export type ShotFeedback = 'green' | 'early' | 'late'
export type Court = {
  mode: PracticeMode | 'duel'
  players: [CourtPlayer, CourtPlayer]
  turn: 0 | 1
  scores: [number, number]
  attempts: number
  makes: number
  streak: number
  bestStreak: number
  points: 1 | 2
  seconds: number
  ball: Ball | null
  shot: ShotFeedback | null
  result: 'made' | 'missed' | 'blocked' | 'clock' | null
  finished: boolean
  winner: 0 | 1 | null
}
export type Match = {
  id: string
  a: string
  b: string
  status: 'pending' | 'playing' | 'done'
  court: Court
  ready: boolean
  /** Only the two participants receive the other player's last live steering input. */
  opponentMotion?: Point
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
    dashLeft: 0, dashCooldown: 0, dashX: 0, dashZ: 0,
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

export function newCourt(solo: boolean, practice: PracticeMode = 'timed'): Court {
  const court: Court = {
    mode: solo ? practice : 'duel', players: positions(0), turn: 0, scores: [0, 0],
    attempts: 0, makes: 0, streak: 0, bestStreak: 0, points: 1,
    seconds: !solo ? POSSESSION_SECONDS : practice === 'timed' ? PRACTICE_SECONDS : 0,
    ball: null, shot: null, result: null,
    finished: false, winner: null,
  }
  if (court.mode === 'spots') moveToSpot(court)
  return court
}

export function moveOnCourt(court: Court, side: 0 | 1, input: Point, dt: number, solo: boolean) {
  const p = court.players[side]
  if (p.dashLeft > 0) return
  const opponent = court.players[other(side)]
  if (!solo && side !== court.turn) p.dir = Math.atan2(opponent.x - p.x, opponent.z - p.z)
  const length = Math.hypot(input.x, input.z)
  p.moving = !court.finished && !p.charging && !p.blockLeft && court.mode !== 'spots' && length > 0.08
  if (!p.moving) return
  const speed = side === court.turn ? 3.5 : 4.15
  const scale = speed * dt / Math.max(1, length)
  const x = clamp(p.x + input.x * scale, -SIDELINE, SIDELINE)
  const z = clamp(p.z + input.z * scale, BASELINE, BACKCOURT)
  const distanceSq = (x - opponent.x) ** 2 + (z - opponent.z) ** 2
  if (solo || distanceSq >= PLAYER_GAP ** 2 ||
      distanceSq > (p.x - opponent.x) ** 2 + (p.z - opponent.z) ** 2) {
    p.x = x
    p.z = z
  }
  p.dir = side === court.turn ? facingHoop(p) : Math.atan2(opponent.x - p.x, opponent.z - p.z)
}

export function canShoot(court: Court, side: 0 | 1) {
  return !court.finished && court.turn === side && !court.ball && !court.players[side].dashLeft &&
    (court.seconds > 0 || court.mode === 'free' || court.mode === 'spots')
}

export function canDash(court: Court, side: 0 | 1) {
  const p = court.players[side]
  return court.mode !== 'spots' && canShoot(court, side) && !p.charging && p.dashCooldown <= 0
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

export function tryDash(court: Court, side: 0 | 1, input: Point) {
  if (!canDash(court, side)) return false
  const p = court.players[side]
  const length = Math.hypot(input.x, input.z)
  let x = 0
  let z = 0
  if (length > 0.08) {
    x = input.x / length
    z = input.z / length
  } else {
    // 空摇杆优先横切到防守人的另一侧。被挤到边线时，沿有空位的方向突破。
    const defender = court.players[other(side)]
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
  if (dashRange(court, x, z) < 0.08) return false
  p.dashX = x
  p.dashZ = z
  p.dashLeft = DASH_SECONDS
  p.dashCooldown = DASH_COOLDOWN
  p.moving = true
  return true
}

function advanceDash(court: Court, dt: number) {
  const p = court.players[court.turn]
  p.dashCooldown = p.dashCooldown <= dt + EPSILON ? 0 : p.dashCooldown - dt
  if (!p.dashLeft) return
  // 先加速蹬地，再减速站稳；积分位移消除刷新率差异。
  const t0 = 1 - p.dashLeft / DASH_SECONDS
  const t1 = Math.min(1, t0 + dt / DASH_SECONDS)
  const distance = DASH_DISTANCE * (t1 - t0) * (1.45 - 0.45 * (t0 + t1))
  const range = dashRange(court, p.dashX, p.dashZ)
  p.x = clamp(p.x + p.dashX * Math.min(distance, range), -SIDELINE, SIDELINE)
  p.z = clamp(p.z + p.dashZ * Math.min(distance, range), BASELINE, BACKCOURT)
  p.dir = facingHoop(p)
  p.dashLeft = range <= distance || t1 >= 1 - EPSILON ? 0 : p.dashLeft - dt
  p.moving = p.dashLeft > 0
}

export function canBlock(court: Court, side: 0 | 1) {
  return court.mode === 'duel' && !court.finished && court.turn !== side &&
    !court.ball && court.seconds > 0 && court.players[side].cooldown <= 0
}

export function tryBlock(court: Court, side: 0 | 1) {
  if (!canBlock(court, side)) return false
  const p = court.players[side]
  p.blockLeft = BLOCK_SECONDS
  p.cooldown = BLOCK_COOLDOWN
  p.moving = false
  return true
}

export function shotValue(p: Point): 1 | 2 {
  return Math.hypot(p.x - HOOP.x, p.z - HOOP.z) > TWO_POINT_RADIUS ? 2 : 1
}

export function chargeShot(court: Court, side: 0 | 1) {
  const p = court.players[side]
  if (p.charging || !canShoot(court, side)) return false
  p.charging = true
  p.moving = false
  p.dir = facingHoop(p)
  return true
}

export function cancelShot(court: Court, side: 0 | 1) {
  court.players[side].charging = false
}

export function timingWindow(court: Court, side: 0 | 1, solo: boolean) {
  const p = court.players[side]
  const defender = court.players[other(side)]
  const dx = defender.x - p.x
  const dz = defender.z - p.z
  const covered = !solo && dx * dx + dz * dz < 1.45 ** 2 &&
    dx * (HOOP.x - p.x) + dz * (HOOP.z - p.z) > 0
  const distance = Math.hypot(p.x - HOOP.x, p.z - HOOP.z)
  const scale = clamp(1 + (6 - distance) * 0.09, 0.74, 1.35)
  return SHOT_WINDOW * scale * (covered ? 0.52 : 1)
}

export function ballInHand(player: CourtPlayer) {
  const local = player.charging ? READY_BALL : DRIBBLE_BALL
  const sin = Math.sin(player.dir)
  const cos = Math.cos(player.dir)
  return {
    x: player.x + sin * local.z + cos * local.x,
    y: local.y,
    z: player.z + cos * local.z - sin * local.x,
  }
}

export function releaseShot(court: Court, side: 0 | 1, heldMs: number, solo: boolean) {
  const p = court.players[side]
  if (!p.charging || !canShoot(court, side)) {
    p.charging = false
    return
  }
  p.dir = facingHoop(p)
  const start = ballInHand(p)
  const error = clamp(heldMs / SHOT_MS, 0, 1.3) - SHOT_CENTER
  const window = timingWindow(court, side, solo)
  court.shot = Math.abs(error) <= window ? 'green' : error < 0 ? 'early' : 'late'
  // 早松手会偏短，迟松手会偏长。球仍按实际轨迹碰撞，压线球可能弹进。
  const miss = clamp((Math.abs(error) - window) * 2.75, 0, 1.5) * Math.sign(error)
  const aimX = HOOP.x + (Math.sin(p.dir) - Math.cos(p.dir) * 0.38) * miss
  const aimZ = HOOP.z + (Math.cos(p.dir) + Math.sin(p.dir) * 0.38) * miss
  const flight = clamp(0.76 + Math.hypot(aimX - start.x, aimZ - start.z) * 0.052, 0.84, 1.22)
  court.points = solo ? 1 : shotValue(p)
  court.ball = {
    ...start, vx: (aimX - start.x) / flight,
    vy: (HOOP.y - start.y) / flight + GRAVITY * flight / 2,
    vz: (aimZ - start.z) / flight, age: 0, made: false,
  }
  p.charging = false
  court.attempts++
  court.result = null
}

function reflect(ball: Ball, x: number, y: number, z: number, amount: number) {
  const speed = ball.vx * x + ball.vy * y + ball.vz * z
  if (speed >= 0) return
  ball.vx -= (1 + amount) * speed * x
  ball.vy -= (1 + amount) * speed * y
  ball.vz -= (1 + amount) * speed * z
}

// 掌心必须在球的上升路径内，提前跳或站在身后都无法拦截。
function contest(b: Ball, defender: CourtPlayer, elapsed: number) {
  const left = defender.blockLeft - elapsed
  if (left <= 0 || left >= BLOCK_SECONDS - 0.055 || b.vy <= 0) return false
  const dx = defender.x - b.x
  const dz = defender.z - b.z
  if (dx * b.vx + dz * b.vz < 0 || dx * dx + dz * dz > 0.66 ** 2) return false
  const reach = 2.03 + 0.62 * Math.sin(left / BLOCK_SECONDS * Math.PI)
  if (b.y - BALL_RADIUS > reach) return false
  b.vx = b.vx * -0.25 + (dx > 0 ? -1.7 : 1.7)
  b.vy = -2.6
  b.vz = Math.abs(b.vz) * 0.42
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
  court.turn = other(court.turn)
  court.players = positions(court.turn)
  court.seconds = POSSESSION_SECONDS
  court.shot = null
}

export function advanceCourt(court: Court, dt: number, solo: boolean) {
  if (court.finished || dt <= 0) return
  if (court.players[court.turn].dashCooldown > 0) {
    advanceDash(court, court.mode === 'free' ? dt : Math.min(dt, court.seconds))
  }
  court.seconds = court.seconds <= dt + EPSILON ? 0 : court.seconds - dt
  const defender = court.players[other(court.turn)]
  if (court.ball) {
    const ball = court.ball
    const madeBefore = ball.made
    // 距离篮圈较远时按抛物线推进，靠近篮圈或封盖时再缩小步长。
    const duration = court.result === 'blocked' ? BLOCKED_LIMIT : FLIGHT_LIMIT
    const span = Math.min(dt, duration - ball.age)
    for (let elapsed = 0; elapsed < span;) {
      const blocking = !solo && defender.blockLeft > elapsed && ball.age < 0.18 && court.result !== 'blocked'
      const nearRim = !ball.made && Math.abs(ball.y - HOOP.y) < 0.52 && ball.z < HOOP.z + 1
      const step = Math.min(span - elapsed, blocking || nearRim ? 1 / 180 : 1 / 36)
      stepBall(ball, step)
      elapsed += step
      if (blocking && contest(ball, defender, elapsed)) court.result = 'blocked'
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
    court.players[0].charging = false
    court.players[0].moving = false
    court.players[0].dashLeft = 0
    court.finished = true
  }
}
