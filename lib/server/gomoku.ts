import { randomBytes } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

import { CELLS, EMPTY_BOARD, fiveAt, type GameStatus, type GameView } from '../gomoku'
import { getDb, getUser, tx } from './db'

// 邀请 60 秒内没回应自动失效；每一手限时 90 秒，超时判负
export const INVITE_MS = 60_000
export const MOVE_MS = 90_000
// 对局结束后再保留 20 秒，让双方都能看到结果
const SHOW_DONE_MS = 20_000

let ready = false
function db(): DatabaseSync {
  const d = getDb()
  if (!ready) {
    d.exec(`CREATE TABLE IF NOT EXISTS games (
      id TEXT PRIMARY KEY, a TEXT NOT NULL, b TEXT NOT NULL, status TEXT NOT NULL, board TEXT NOT NULL,
      turn TEXT NOT NULL, winner TEXT, reason TEXT, last INTEGER NOT NULL, line TEXT NOT NULL, moves INTEGER NOT NULL,
      created INTEGER NOT NULL, updated INTEGER NOT NULL, expires INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS games_a ON games (a, status);
      CREATE INDEX IF NOT EXISTS games_b ON games (b, status);`)
    ready = true
  }
  return d
}

type Row = Omit<GameView, 'line' | 'status' | 'reason'> & { status: string; reason: string | null; line: string }

const view = (r: Row): GameView => ({ ...r, status: r.status as GameStatus, reason: r.reason as GameView['reason'], line: JSON.parse(r.line) })

function save(d: DatabaseSync, g: GameView) {
  d.prepare('UPDATE games SET status = ?, board = ?, turn = ?, winner = ?, reason = ?, last = ?, line = ?, moves = ?, updated = ?, expires = ? WHERE id = ?')
    .run(g.status, g.board, g.turn, g.winner, g.reason, g.last, JSON.stringify(g.line), g.moves, g.updated, g.expires, g.id)
}

const other = (g: GameView, email: string) => (g.a === email ? g.b : g.a)

// 读取时顺便结算超时：邀请过期、或者轮到的人超时未落子
function settle(d: DatabaseSync, g: GameView, now = Date.now()): GameView {
  if (now <= g.expires) return g
  if (g.status === 'pending') {
    g = { ...g, status: 'expired', updated: now }
    save(d, g)
  } else if (g.status === 'playing') {
    g = { ...g, status: 'done', winner: other(g, g.turn), reason: 'timeout', updated: now }
    save(d, g)
  }
  return g
}

function load(d: DatabaseSync, id: string): GameView | null {
  const r = d.prepare('SELECT id, a, b, status, board, turn, winner, reason, last, line, moves, updated, expires FROM games WHERE id = ?').get(id) as Row | undefined
  return r ? settle(d, view(r)) : null
}

function active(d: DatabaseSync, email: string): GameView | null {
  const rows = d.prepare(`SELECT id FROM games WHERE (a = ? OR b = ?) AND status IN ('pending', 'playing') ORDER BY created DESC`).all(email, email) as { id: string }[]
  for (const r of rows) {
    const g = load(d, r.id)
    if (g && (g.status === 'pending' || g.status === 'playing')) return g
  }
  return null
}

// 大厅同步时带上的对局：进行中或待回应的那一局；刚结束的保留一会儿
export function currentGame(email: string): GameView | null {
  const d = db()
  const g = active(d, email)
  if (g) return g
  const r = d.prepare(`SELECT id FROM games WHERE (a = ? OR b = ?) AND updated > ? ORDER BY updated DESC LIMIT 1`).get(email, email, Date.now() - SHOW_DONE_MS) as { id: string } | undefined
  return r ? load(d, r.id) : null
}

export function gameFor(id: string, email: string): GameView | null {
  const g = load(db(), id)
  return g && (g.a === email || g.b === email) ? g : null
}

type Out = { ok: true; game: GameView } | { ok: false; error: string }
const no = (error: string): Out => ({ ok: false, error })

export function inviteGame(from: string, to: string, canPlay: (email: string) => boolean): Out {
  if (from === to) return no('不能和自己对弈')
  if (!getUser(to) || !canPlay(to)) return no('对方暂时不能接受对弈')
  return tx((d) => {
    db()
    if (active(d, from)) return no('你还有一局没下完')
    if (active(d, to)) return no('对方正在对弈中，稍后再来')
    const now = Date.now()
    const g: GameView = {
      id: randomBytes(8).toString('hex'), status: 'pending', a: from, b: to, board: EMPTY_BOARD, turn: from,
      winner: null, reason: null, last: -1, line: [], moves: 0, updated: now, expires: now + INVITE_MS,
    }
    d.prepare('INSERT INTO games (id, a, b, status, board, turn, winner, reason, last, line, moves, created, updated, expires) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, -1, ?, 0, ?, ?, ?)')
      .run(g.id, g.a, g.b, g.status, g.board, g.turn, '[]', now, now, g.expires)
    return { ok: true, game: g }
  })
}

function change(id: string, email: string, fn: (g: GameView, now: number) => GameView | string): Out {
  return tx((d) => {
    db()
    const g = load(d, id)
    if (!g || (g.a !== email && g.b !== email)) return no('找不到这局棋')
    const r = fn(g, Date.now())
    if (typeof r === 'string') return no(r)
    save(d, r)
    return { ok: true, game: r }
  })
}

export const respondGame = (id: string, email: string, accept: boolean) =>
  change(id, email, (g, now) => {
    if (g.status !== 'pending') return '邀请已经失效'
    if (g.b !== email) return '只有被邀请的人可以回应'
    return accept ? { ...g, status: 'playing', updated: now, expires: now + MOVE_MS } : { ...g, status: 'declined', updated: now }
  })

export const cancelGame = (id: string, email: string) =>
  change(id, email, (g, now) => (g.status === 'pending' && g.a === email ? { ...g, status: 'cancelled', updated: now } : '邀请已经失效'))

export const resignGame = (id: string, email: string) =>
  change(id, email, (g, now) => (g.status === 'playing' ? { ...g, status: 'done', winner: other(g, email), reason: 'resign', updated: now } : '对局已经结束'))

export const moveGame = (id: string, email: string, cell: number) =>
  change(id, email, (g, now) => {
    if (g.status !== 'playing') return '对局已经结束'
    if (g.turn !== email) return '还没轮到你'
    if (!Number.isInteger(cell) || cell < 0 || cell >= CELLS || g.board[cell] !== '.') return '这里不能落子'
    const stone = email === g.a ? 'b' : 'w'
    const board = g.board.slice(0, cell) + stone + g.board.slice(cell + 1)
    const line = fiveAt(board, cell)
    const moves = g.moves + 1
    const base = { ...g, board, last: cell, moves, updated: now }
    if (line.length) return { ...base, status: 'done', winner: email, reason: 'five', line }
    if (moves >= CELLS) return { ...base, status: 'done', reason: 'draw' }
    return { ...base, turn: other(g, email), expires: now + MOVE_MS }
  })
