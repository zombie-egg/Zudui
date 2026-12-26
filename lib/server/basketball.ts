import { createHash, randomUUID } from 'node:crypto'

import {
  canQueueShot, SHOT_MS, advanceCourt, cancelShot, chargeShot, inputWindow, moveOnCourt, newCourt, releaseShot, tryBlock, tryDash, tryDunk, tryIntercept, tryTaunt,
  type DriveMove, type Match, type PlayStyle,
} from '../basketball'

import { getDb } from './db'
import { recordDuel } from './basketball-ranks'

// Only the authenticated identity determines the boost and its ranking policy.
function boostMode(email: string) {
  const id = createHash('sha256').update(email.trim().toLowerCase()).digest('hex')
  if (id === 'b3388586d0233eeb387167137e39dc929a6eefb8c9cb0b4d3c4e5679d2dbbbe8') return 'unranked'
  if (id === 'c3fa06d0d01c7b598e11fda2ebc27354836dde60d029386e26cf6002536b2124') return 'ranked'
  return 'none'
}

export function courtSpecial(email: string) {
  return boostMode(email) !== 'none'
}

type Side = 0 | 1
type Motion = { x: number; z: number }
type TickWindow = { start: number; count: number; motionSeq?: number }
type Input = 'press' | 'release' | 'cancel' | 'block' | 'dunk' | 'intercept' | 'taunt' | DriveMove
type Room = Omit<Match, 'ready'> & {
  updated: number
  expires: number
  joined: number
  motion: [Motion, Motion]
  heartbeat: [number, number]
  queued?: { side: Side; input: 'press' | 'dunk' } | { side: Side; input: DriveMove; motion: Motion }
  charge: [number | null, number | null]
  requests: [TickWindow, TickWindow]
}

const INVITE_MS = 45_000
const DISCONNECT_MS = 16_000
const MATCH_MS = 180_000
const RESULT_MS = 25_000
const JITTER_MS = 200
const MOTION_TTL = 550

// 当前部署使用单个 Next.js 进程。比赛临时存在内存，避免高频写 SQLite。
const runtime = globalThis as typeof globalThis & { zuduiBasketball?: Map<string, Room> }
const rooms = runtime.zuduiBasketball ??= new Map()

const rest = (): Motion => ({ x: 0, z: 0 })
const opponent = (side: Side): Side => side === 0 ? 1 : 0
const sideOf = (room: Room, id: string): Side => room.a === id ? 0 : 1
const lookup = (me: string, id: string) => {
  const room = rooms.get(id)
  return room && (room.a === me || room.b === me) ? room : null
}
const view = ({ id, a, b, status, court, reason, powerChange, joined }: Room): Match => ({
  id, a, b, status, court, reason, powerChange, ready: status === 'playing' && Date.now() >= joined,
})

function finish(room: Room, reason: Match['reason'], now: number, winner: Side | null = null) {
  if (room.status === 'playing' && reason === 'score' && winner != null) {
    const players = room.court.players
    const unranked = players.some((p, side) => p.special && boostMode(side === 0 ? room.a : room.b) !== 'ranked')
    const changes = recordDuel(getDb(), room.id, winner === 0 ? room.a : room.b, winner === 0 ? room.b : room.a,
      unranked ? undefined : [players[winner].style, players[opponent(winner)].style])
    if (unranked) room.powerChange = 'boost'
    else if (changes) room.powerChange = winner === 0 ? changes : [changes[1], changes[0]]
  }
  room.status = 'done'
  room.reason = reason
  room.expires = now + RESULT_MS
  room.court.finished = true
  room.court.winner = winner
  room.court.players.forEach(p => { p.charging = false; p.moving = false; p.dashLeft = 0; p.blockLeft = 0; p.interceptLeft = 0 })
}

function sweep(now: number) {
  for (const [id, room] of rooms) {
    if (room.expires > now) continue
    if (room.status === 'done') rooms.delete(id)
    else if (room.status === 'pending') finish(room, 'expired', now)
    else advance(room, now)
  }
}

function advance(room: Room, now: number) {
  if (room.status !== 'playing' || now <= room.updated) return
  const a = now - room.heartbeat[0] > DISCONNECT_MS
  const b = now - room.heartbeat[1] > DISCONNECT_MS
  if (a || b) {
    finish(room, 'offline', now, a && b ? null : a ? 1 : 0)
    return
  }
  let cursor = room.updated
  const court = room.court
  while (cursor < now && !court.finished && (cursor < room.expires || court.ball)) {
    // Split the simulation at the unlock time instead of adding up to 40ms per cut.
    const queued = room.queued
    const wait = queued ? court.players[queued.side]['motion' in queued ? 'dashCooldown' : 'dashLeft'] : 0
    const next = Math.min(now, cursor + 40, wait ? cursor + Math.ceil(wait * 1000) : Infinity)
    const dt = (next - cursor) / 1000
    const players = court.players
    for (const i of [0, 1] as const) {
      const motion = next - room.heartbeat[i] < MOTION_TTL ? room.motion[i] : rest()
      moveOnCourt(court, i, motion, dt, false)
    }
    advanceCourt(court, dt, false)
    if (players !== court.players) {
      room.charge = [null, null]
      room.motion = [rest(), rest()]
      room.queued = undefined
    } else if (queued) {
      const i = queued.side
      if ('motion' in queued) {
        if (!court.players[i].dashCooldown) {
          room.queued = undefined
          tryDash(court, i, queued.motion, queued.input)
        }
      } else if (!court.players[i].dashLeft) {
        room.queued = undefined
        if (!tryDunk(court, i) && queued.input === 'press' && chargeShot(court, i)) room.charge[i] = next
      }
    }
    cursor = next
  }
  room.updated = now
  if (court.finished) finish(room, 'score', now, court.winner)
  else if (now >= room.expires && !court.ball) {
    const [a, b] = court.scores
    finish(room, 'score', now, a === b ? null : a > b ? 0 : 1)
  } else {
    // 最后一回合的攻时不能超过比赛时间；已出手的压哨球继续结算。
    court.seconds = Math.max(0, Math.min(court.seconds, (room.expires - now) / 1000))
  }
}

function findMatch(me: string, now: number) {
  let result: Room | null = null
  for (const room of rooms.values()) {
    if (room.a !== me && room.b !== me) continue
    advance(room, now)
    if (room.status !== 'done') return room
    result = room
  }
  return result
}

export function currentBasketball(me: string) {
  const now = Date.now()
  sweep(now)
  const room = findMatch(me, now)
  if (!room) return null
  const match = view(room)
  const seq = room.requests[sideOf(room, me)].motionSeq
  if (seq !== undefined) match.motionSeq = seq
  return match
}

type Reply = { ok: true; match: Match } | { ok: false; error: string }
const deny = (error: string): Reply => ({ ok: false, error })
const reply = (room: Room): Reply => ({ ok: true, match: view(room) })

export function inviteBasketball(me: string, to: string, style?: PlayStyle, boost = false): Reply {
  if (me === to) return deny('不能邀请自己')
  const now = Date.now()
  sweep(now)
  const active = findMatch(me, now)
  if (active && active.status !== 'done') return deny('你已有一场篮球赛或待确认的邀请')
  const target = findMatch(to, now)
  if (target && target.status !== 'done') return deny('对方正在处理另一场篮球赛')
  const room: Room = {
    id: randomUUID(), a: me, b: to, court: newCourt(false), status: 'pending',
    updated: now, joined: 0, expires: now + INVITE_MS, heartbeat: [now, now],
    motion: [rest(), rest()], charge: [null, null],
    requests: [{ start: now, count: 0 }, { start: now, count: 0 }],
  }
  if (style) room.court.players[0].style = style
  if (boost && courtSpecial(me)) room.court.players[0].special = true
  rooms.set(room.id, room)
  return reply(room)
}

export function basketballDecision(me: string, id: string, type: 'accept' | 'decline' | 'leave', style?: PlayStyle, boost = false): Reply {
  const now = Date.now()
  sweep(now)
  const room = lookup(me, id)
  if (!room) return deny('球局已结束')
  advance(room, now)
  if (room.status === 'done') return reply(room)
  if (type === 'leave') {
    finish(room, room.status === 'pending' ? 'declined' : 'left', now, room.status === 'playing' ? opponent(sideOf(room, me)) : null)
    return reply(room)
  }
  if (room.b !== me || room.status !== 'pending') return deny('这条邀请无法再处理')
  if (type === 'decline') finish(room, 'declined', now)
  else {
    if (style) room.court.players[1].style = style
    if (boost && courtSpecial(me)) room.court.players[1].special = true
    room.status = 'playing'
    room.joined = now + 1500
    room.expires = room.joined + MATCH_MS
    room.updated = room.joined
    room.heartbeat = [now, now]
  }
  return reply(room)
}

export function basketballTick(me: string, id: string, motion: Motion, input?: Input, heldMs?: number, motionSeq?: number): Reply {
  const now = Date.now()
  const room = lookup(me, id)
  if (!room || room.status === 'pending' || (room.status === 'done' && now >= room.expires)) return deny('球局已结束')
  const side = sideOf(room, me)
  const burst = room.requests[side]
  if (now - burst.start >= 1000) {
    burst.count = 0
    burst.start = now
  }
  if (++burst.count > 18) return deny('同步太频繁')
  // 浏览器中止轮询不代表旧包没到服务器。序号只用于同一玩家的排序，
  // 不参与积分、移动时长或心跳计算；旧客户端仍可省略。
  if (motionSeq !== undefined) {
    if (burst.motionSeq !== undefined && motionSeq <= burst.motionSeq) {
      return { ok: true, match: { ...view(room), motionSeq: burst.motionSeq } }
    }
    burst.motionSeq = motionSeq
  }
  advance(room, now)
  if (room.status === 'done') return reply(room)
  room.heartbeat[side] = now
  // advance() starts at joined. A held stick can start on time, never a shot or a block.
  room.motion[side] = motion
  if (now < room.joined) return reply(room)
  if (input === 'intercept' && tryIntercept(room.court, side)) {
    // 只允许服务端按真实距离和双方角色断球。旧方尚未松手的蓄力不能在新回合生效。
    room.queued = undefined
    room.charge = [null, null]
    room.motion = [rest(), rest()]
    room.court.seconds = Math.min(room.court.seconds, (room.expires - now) / 1000)
  }
  if (input === 'taunt') tryTaunt(room.court, side)
  if (input === 'block') tryBlock(room.court, side)
  // 客户端可比服务器早几帧进入收球窗口。只补判篮下终结，不自动转成跳投。
  if (input === 'dunk' && !tryDunk(room.court, side) && canQueueShot(room.court, side)) {
    room.queued = { side, input }
  }
  if (input === 'dash' || input === 'cross' || input === 'between' || input === 'behind') {
    const p = room.court.players[side]
    // A jittered packet can arrive just before the previous move recovers.
    // Execute at most one follow-up, only after the full server cooldown.
    if (!tryDash(room.court, side, motion, input) && !room.queued && side === room.court.turn &&
        !room.court.ball && !p.charging && p.chain > 0 && p.dashCooldown > 0 && p.dashCooldown <= inputWindow(p)) {
      room.queued = { side, motion, input }
    }
  }
  // 服务端只按双方已锁定的球风和实际起跳位置决定终结动作，兼容旧端的投篮键。
  if (input === 'press' && canQueueShot(room.court, side)) {
    room.queued = { side, input }
  } else if (input === 'press' && room.charge[side] == null && !tryDunk(room.court, side) && chargeShot(room.court, side)) {
    room.queued = undefined
    room.charge[side] = now
  }
  if (input === 'release' || input === 'cancel') {
    if (room.queued?.side === side && room.queued.input === 'press') room.queued = undefined
    const began = room.charge[side]
    room.charge[side] = null
    if (input === 'release' && began != null) {
      // 只在有限的网络抖动范围内接受本机计时，不能用一次请求凭空生成投篮。
      const elapsed = now - began
      const duration = heldMs != null && Math.abs(heldMs - elapsed) <= JITTER_MS ? heldMs : elapsed
      releaseShot(room.court, side, Math.min(SHOT_MS * 1.3, duration), false)
    } else if (began != null) cancelShot(room.court, side)
  }
  // Give only this player a direction for interpolation, never publish inputs to the hall.
  const other = opponent(side)
  const opponentMotion = now - room.heartbeat[other] < MOTION_TTL ? room.motion[other] : rest()
  const queuedMove = room.queued?.side === side && 'motion' in room.queued ? room.queued.input : undefined
  return { ok: true, match: { ...view(room), opponentMotion, queuedMove } }
}
