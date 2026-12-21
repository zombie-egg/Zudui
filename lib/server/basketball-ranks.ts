import { PLAY_STYLES, type PlayStyle, type PowerChange } from '../basketball'
import type { DatabaseSync } from 'node:sqlite'

export type RankedPlayer = {
  name: string
  wins: number
  games: number
  mine: boolean
  rank: number
  points?: number
}

type Board = { top: RankedPlayer[]; me: RankedPlayer | null }
export type BasketballRanks = { wins: Board; rate: Board; power: Record<PlayStyle, Board> }

export function transfer(winner: number, loser: number) {
  const gain = Math.round(40 / (1 + 10 ** ((winner - loser) / 400)))
  return Math.min(loser, Math.max(4, Math.min(36, gain)))
}

// 比赛 ID、胜负与双方战力一起提交。旧战绩没有出场球员，不回填。
export function recordDuel(db: DatabaseSync, id: string, winner: string, loser: string,
  styles?: [PlayStyle, PlayStyle]): [PowerChange, PowerChange] | undefined {
  if (winner === loser) return
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = db.prepare(`INSERT INTO basketball_results (match_id, winner, loser)
      SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE email = ?)
      AND EXISTS (SELECT 1 FROM users WHERE email = ?)
      ON CONFLICT(match_id) DO NOTHING`).run(id, winner, loser, winner, loser)
    let changes: [PowerChange, PowerChange] | undefined
    if (result.changes && styles) {
      const find = db.prepare('SELECT points FROM basketball_power WHERE email=? AND style=?')
      const a = Number(find.get(winner, styles[0])?.points ?? 1000)
      const b = Number(find.get(loser, styles[1])?.points ?? 1000)
      const delta = transfer(a, b)
      const save = db.prepare(`INSERT INTO basketball_power(email,style,points,wins,games) VALUES(?,?,?,?,1)
        ON CONFLICT(email,style) DO UPDATE SET points=excluded.points,wins=wins+excluded.wins,games=games+1`)
      save.run(winner, styles[0], a + delta, 1)
      save.run(loser, styles[1], b - delta, 0)
      changes = [{ points: a + delta, delta }, { points: b - delta, delta: -delta }]
    }
    db.exec('COMMIT')
    return changes
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}

export function basketballRanks(db: DatabaseSync, me: string, banned: string[]): BasketballRanks {
  const totals = db.prepare(`
    WITH appearances AS (
      SELECT winner AS email, 1 AS win FROM basketball_results
      UNION ALL
      SELECT loser, 0 FROM basketball_results
    ), totals AS (
      SELECT email, sum(win) AS wins, count(*) AS games FROM appearances GROUP BY email
    )
    SELECT t.email, t.wins, t.games, json_extract(p.data, '$.nickname') AS name
    FROM totals t JOIN users u ON u.email=t.email JOIN profiles p ON p.email=t.email
    ORDER BY t.email
  `).all() as {email: string; wins: number; games: number; name: string | null}[]
  const excluded = new Set(banned)
  const rows = totals.filter(p => !excluded.has(p.email))
  type Row = typeof rows[number] & { points?: number }
  const wins = (a: Row, b: Row) => b.wins - a.wins
  const rate = (a: Row, b: Row) => b.wins * a.games - a.wins * b.games
  function board(compare: typeof wins, secondary: typeof wins, entries: Row[] = rows) {
    const top: RankedPlayer[] = []
    let personal: RankedPlayer | null = null
    let rank = 0
    const sorted = [...entries].sort((a, b) => compare(a, b) || secondary(a, b))
    for (const [i, p] of sorted.entries()) {
      if (!i || compare(sorted[i-1], p)) rank = i + 1
      const player = { ...(p.points == null ? {} : { points: p.points }), rank, name: p.name?.trim() || '同学', wins: p.wins, games: p.games, mine: p.email === me }
      if (player.mine) personal = player
      if (i < 50) top.push(player)
    }
    return { top, me: personal }
  }
  const scores = db.prepare(`SELECT t.*, json_extract(p.data, '$.nickname') AS name
    FROM basketball_power t JOIN users u ON u.email=t.email JOIN profiles p ON p.email=t.email
    ORDER BY t.email`).all() as (Row & {style: PlayStyle})[]
  const power = {} as Record<PlayStyle, Board>
  for (const style of PLAY_STYLES) {
    power[style] = board((a, b) => b.points! - a.points!, wins,
      scores.filter(p => p.style === style && !excluded.has(p.email)))
  }
  return { wins: board(wins, rate), rate: board(rate, wins), power }
}
