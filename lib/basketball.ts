export const HOOP = { x: 0, y: 2.62, z: -5.78, radius: 0.23, tube: 0.022, board: -6.02 }
export const BALL_RADIUS = 0.135
export const SHOT_MS = 1100
export const SHOT_CENTER = 0.63
export const SHOT_WINDOW = 0.12
export const PRACTICE_SECONDS = 45
export const POSSESSION_SECONDS = 12
export const WIN_SCORE = 7

type Point = { x: number; z: number }
export type CourtPlayer = Point & { dir: number; moving: boolean; charging: boolean }
export type Ball = { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; made: boolean }
export type ShotFeedback = 'green' | 'early' | 'late'
export type Court = {
  players: [CourtPlayer, CourtPlayer]
  turn: 0 | 1
  scores: [number, number]
  attempts: number
  makes: number
  seconds: number
  ball: Ball | null
  shot: ShotFeedback | null
  result: 'made' | 'missed' | 'clock' | null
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
  reason?: 'score' | 'left' | 'offline' | 'declined' | 'expired'
}

const GRAVITY = 12
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const other = (side: 0 | 1) => side === 0 ? 1 : 0

export function facingHoop(p: Point) {
  return Math.atan2(-p.x, HOOP.z - p.z)
}

function positions(offense: 0 | 1): Court['players'] {
  const player = (x: number, z: number) => ({ x, z, dir: facingHoop({ x, z }), moving: false, charging: false })
  const a = player(0.2, 0.3)
  const b = player(-0.8, -2.5)
  return offense === 0 ? [a, b] : [b, a]
}

export function newCourt(solo: boolean): Court {
  return {
    players: positions(0), turn: 0, scores: [0, 0], attempts: 0, makes: 0,
    seconds: solo ? PRACTICE_SECONDS : POSSESSION_SECONDS, ball: null, shot: null, result: null,
    finished: false, winner: null,
  }
}

export function moveOnCourt(court: Court, side: 0 | 1, input: Point, dt: number, solo: boolean) {
  const p = court.players[side]
  const mag = Math.min(1, Math.hypot(input.x, input.z))
  p.moving = !court.finished && !p.charging && mag > 0.08
  if (!p.moving) return
  const length = Math.hypot(input.x, input.z)
  const speed = side === court.turn ? 3.5 : 4.15
  const x = clamp(p.x + input.x / length * speed * mag * dt, -3.65, 3.65)
  const z = clamp(p.z + input.z / length * speed * mag * dt, -4.65, 2.3)
  const opponent = court.players[other(side)]
  if (solo || Math.hypot(x - opponent.x, z - opponent.z) >= 0.65 ||
      Math.hypot(x - opponent.x, z - opponent.z) > Math.hypot(p.x - opponent.x, p.z - opponent.z)) {
    p.x = x
    p.z = z
  }
  p.dir = side === court.turn ? facingHoop(p) : Math.atan2(opponent.x - p.x, opponent.z - p.z)
}

export function canShoot(court: Court, side: 0 | 1) {
  return !court.finished && court.turn === side && !court.ball && court.seconds > 0
}

export function chargeShot(court: Court, side: 0 | 1) {
  const p = court.players[side]
  if (p.charging || !canShoot(court, side)) return false
  p.charging = true
  p.dir = facingHoop(p)
  return true
}

export function cancelShot(court: Court, side: 0 | 1) {
  court.players[side].charging = false
}

export function timingWindow(court: Court, side: 0 | 1, solo: boolean) {
  const p = court.players[side]
  const defender = court.players[other(side)]
  const covered = !solo && Math.hypot(p.x - defender.x, p.z - defender.z) < 1.45 && defender.z < p.z + 0.15
  return covered ? SHOT_WINDOW * 0.52 : SHOT_WINDOW
}

export function ballInHand(player: CourtPlayer) {
  const forward = player.charging ? 0.27 : 0.34
  return {
    x: player.x + Math.sin(player.dir) * forward,
    y: player.charging ? 1.46 : 0.92,
    z: player.z + Math.cos(player.dir) * forward,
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
  const miss = clamp((Math.abs(error) - window) * 2.05, 0, 1.25) * Math.sign(error)
  const aimX = -Math.sign(error) * Math.abs(miss) * 0.30
  const aimZ = HOOP.z - miss
  const flight = clamp(0.90 + Math.hypot(aimX - start.x, aimZ - start.z) * 0.038, 0.92, 1.23)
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
  const planar = Math.hypot(dx, dz)
  if (planar > 0.01) {
    const offset = 1 - HOOP.radius / planar
    const nx = dx * offset
    const ny = b.y - HOOP.y
    const nz = dz * offset
    const distance = Math.hypot(nx, ny, nz)
    const contact = BALL_RADIUS + HOOP.tube
    if (distance > 0.00001 && distance < contact) {
      const push = (contact - distance) / distance
      b.x += nx * push
      b.y += ny * push
      b.z += nz * push
      reflect(b, nx / distance, ny / distance, nz / distance, 0.48)
    }
  }

  const cross = oldY > HOOP.y && b.y <= HOOP.y
  if (cross && b.vy < 0) {
    const f = (oldY - HOOP.y) / (oldY - b.y)
    const x = oldX + (b.x - oldX) * f - HOOP.x
    const z = oldZ + (b.z - oldZ) * f - HOOP.z
    if (Math.hypot(x, z) < HOOP.radius - BALL_RADIUS - HOOP.tube / 2) b.made = true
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
}

export function advanceCourt(court: Court, dt: number, solo: boolean) {
  if (court.finished) return
  court.seconds = Math.max(0, court.seconds - dt)
  if (court.ball) {
    const ball = court.ball
    const madeBefore = ball.made
    // 分小步检测篮圈，避免低帧率或网络间隔较长时球直接穿过。
    for (let left = dt; left > 0;) {
      const step = Math.min(left, 1 / 180)
      stepBall(ball, step)
      left -= step
    }
    if (!madeBefore && ball.made) {
      court.scores[court.turn]++
      court.makes++
      court.result = 'made'
    }
    if (ball.age >= 2.1 || Math.abs(ball.x) > 6 || ball.z < -7.5 || ball.z > 5) {
      court.ball = null
      if (!ball.made) court.result = 'missed'
      if (!solo) nextPossession(court)
    }
  } else if (!solo && court.seconds <= 0) {
    court.result = 'clock'
    nextPossession(court)
  }
  if (solo && court.seconds <= 0 && !court.ball) {
    court.players[0].charging = false
    court.finished = true
  }
}
