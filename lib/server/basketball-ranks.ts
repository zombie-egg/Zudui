import type { DatabaseSync } from 'node:sqlite'

export type RankedPlayer = {
  name: string
  wins: number
  games: number
  mine: boolean
  rank: number
}

export type BasketballRanks = Record<'wins' | 'rate', { top: RankedPlayer[]; me: RankedPlayer | null }>

// 唯一写入入口是线上房间结算。两边轮询同一局也只能留下一个结果。
export function recordDuel(db: DatabaseSync, id: string, winner: string, loser: string) {
  if (winner === loser) return
  db.prepare(`INSERT INTO basketball_results (match_id, winner, loser)
    SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE email = ?)
    AND EXISTS (SELECT 1 FROM users WHERE email = ?)
    ON CONFLICT(match_id) DO NOTHING`).run(id, winner, loser, winner, loser)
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
  type Row = typeof rows[number]
  const wins = (a: Row, b: Row) => b.wins - a.wins
  const rate = (a: Row, b: Row) => b.wins * a.games - a.wins * b.games
  function board(compare: typeof wins, secondary: typeof wins) {
    const top: RankedPlayer[] = []
    let personal: RankedPlayer | null = null
    let rank = 0
    const sorted = [...rows].sort((a, b) => compare(a, b) || secondary(a, b))
    for (const [i, p] of sorted.entries()) {
      if (!i || compare(sorted[i-1], p)) rank = i + 1
      const player = { rank, name: p.name?.trim() || '同学', wins: p.wins, games: p.games, mine: p.email === me }
      if (player.mine) personal = player
      if (i < 50) top.push(player)
    }
    return { top, me: personal }
  }
  return { wins: board(wins, rate), rate: board(rate, wins) }
}
