import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { advanceCourt, newCourt } from '../lib/basketball'
import { createBot } from '../lib/basketball-bot'
import { basketballDecision, currentBasketball, inviteBasketball } from '../lib/server/basketball'
import { basketballRanks, recordDuel, transfer } from '../lib/server/basketball-ranks'
import { getDb } from '../lib/server/db'

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'zudui-rank-'))
const dir = process.env.DATA_DIR
const prior = new DatabaseSync(join(dir, 'zudui.db'))
prior.exec("CREATE TABLE users (email TEXT PRIMARY KEY, name TEXT, hash TEXT, created_at INTEGER); INSERT INTO users VALUES ('old@example.test','old','',0)")
prior.close()
const db = getDb()
test('旧库首次升级时先备份再建表，保留已有用户', () => {
  const backups = readdirSync(dir).filter(name => name.startsWith('pre-basketball-ranks-'))
  assert.equal(backups.length, 1)
  const backup = new DatabaseSync(join(dir, backups[0], 'zudui.db'), { readOnly: true })
  assert.equal(backup.prepare("SELECT name FROM sqlite_master WHERE name='basketball_results'").get(), undefined)
  for (const conn of [db, backup]) assert.equal(conn.prepare("SELECT name FROM users WHERE email='old@example.test'").get()?.name, 'old')
  backup.close()
})
const a = 'one@example.test', b = 'two@example.test', c = 'three@example.test'
function add(email: string, nickname: string) {
  db.prepare("INSERT INTO users VALUES (?, ?, '', 0)").run(email, nickname)
  db.prepare('INSERT INTO profiles VALUES (?, ?)').run(email, JSON.stringify({ nickname }))
}
add(a, '甲')
add(b, '乙')
add(c, '丙')

test('人机、练投、取消、平局和掉线均无战绩，线上决胜只结算一次', t => {
  let now = 100000
  t.mock.method(Date, 'now', () => now)
  for (const difficulty of ['rookie', 'pro'] as const) {
    const botCourt = newCourt(false)
    const bot = createBot(difficulty, () => 0.5)
    for (let i = 0; i < 18000 && !botCourt.finished; i++) {
      bot(botCourt, 1 / 60)
      advanceCourt(botCourt, 1 / 60, false)
    }
    assert.equal(botCourt.winner, 1)
  }
  const practice = newCourt(true)
  advanceCourt(practice, 46, true)
  assert.equal(practice.finished, true)
  assert.deepEqual(basketballRanks(db, a, []).wins.top, [])
  function open() {
    const res = inviteBasketball(a, b)
    assert.ok(res.ok)
    const id = res.match.id
    assert.ok(basketballDecision(b, id, 'accept').ok)
    now += 1600
    return res.match
  }
  basketballDecision(a, open().id, 'leave')
  open()
  now += 20000
  assert.equal(currentBasketball(a)?.reason, 'offline')
  const draw = open()
  draw.court.finished = true
  draw.court.winner = null
  assert.equal(currentBasketball(a)?.reason, 'score')
  assert.deepEqual(basketballRanks(db, a, []).wins.top, [])
  const game = open()
  game.court.scores = [2, 21]
  game.court.finished = true
  game.court.winner = 1
  assert.equal(currentBasketball(b)?.reason, 'score')
  assert.deepEqual(currentBasketball(a)?.powerChange, [{points:980, delta:-20}, {points:1020, delta:20}])
  currentBasketball(a)
  recordDuel(db, game.id, b, a)
  assert.deepEqual(basketballRanks(db, b, []).wins.me, { rank: 1, name: '乙', games: 1, wins: 1, mine: true })
  assert.equal(basketballRanks(db, a, []).rate.me?.wins, 0)
})

test('胜场和胜率独立排序，同值并列，不返回邮箱，排除封禁和虚拟账号', () => {
  db.exec('DELETE FROM basketball_results')
  recordDuel(db, 'bot', a, 'bot')
  recordDuel(db, 'self', a, a)
  recordDuel(db, '1', a, b)
  recordDuel(db, '2', a, b)
  recordDuel(db, '3', c, a)
  recordDuel(db, '4', b, a)
  const ranks = basketballRanks(db, c, [])
  assert.equal(ranks.wins.top[0].name, '甲')
  assert.equal(ranks.rate.top[0].name, '丙')
  assert.equal(ranks.wins.me?.rank, 2)
  assert.equal(ranks.wins.top[2].rank, 2)
  assert.equal(ranks.rate.me?.games, 1)
  assert.equal(ranks.rate.top[1].games, 4)
  assert.equal(JSON.stringify(ranks).includes('@'), false)
  assert.equal(basketballRanks(db, a, [c]).rate.me?.rank, 1)
})

test('榜单限制 50 位，榜外仍能查询本人', () => {
  db.exec('DELETE FROM basketball_results')
  for (let i = 0; i < 51; i++) {
    const email = i + '@example.test'
    add(email, '同学' + i)
    recordDuel(db, String(i), email, a)
  }
  const ranks = basketballRanks(db, a, [])
  assert.equal(ranks.wins.top.length, 50)
  assert.equal(ranks.rate.me?.rank, 52)
})

test('独立球员战力，同分、逆袭、强胜弱、上下限与去重', () => {
  assert.deepEqual([1000,800,1200,2500,0].map(n => transfer(n,1000)), [20,30,10,4,36])
  assert.equal(transfer(900,2), 2)
  db.exec('DELETE FROM basketball_power')
  for (const s of ['kobe','handle','young','power','sniper','guard'] as const) {
    recordDuel(db, s, a,b,[s,s])
    assert.equal(recordDuel(db, s, a,b,[s,s]), undefined)
    assert.equal(basketballRanks(db,a,[]).power[s].me?.points,1020)
  }
  recordDuel(db,'upset',b,a,['young','kobe'])
  const ranks = basketballRanks(db,a,[]).power
  assert.equal(ranks.kobe.me?.points,998)
  assert.equal(ranks.young.me?.points,1020)
  assert.equal(ranks.young.top[1].points,1002)
  assert.equal(JSON.stringify(ranks).includes('@'),false)
  assert.equal(basketballRanks(db,a,[b]).power.young.top.length,1)
})
test('普通账号无法通过邀请或接受时的开关获得加强', () => {
  const r = inviteBasketball(a, b, 'kobe', true)
  assert.ok(r.ok)
  const reply = basketballDecision(b, r.match.id, 'accept', 'guard', true)
  assert.ok(reply.ok)
  assert.equal(reply.match.court.players.some(p => p.special), false)
  basketballDecision(a, r.match.id, 'leave')
})

test('没有计分授权的加强局不影响任一方战力', t => {
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const prior = basketballRanks(db,a,[]).power
  const r = inviteBasketball(a,b,'kobe')
  assert.ok(r.ok)
  assert.ok(basketballDecision(b,r.match.id,'accept','guard').ok)
  now += 1600
  r.match.court.players[1].special = true
  r.match.court.finished = true
  r.match.court.winner = 0
  assert.equal(currentBasketball(a)?.powerChange,'boost')
  assert.deepEqual(basketballRanks(db,a,[]).power,prior)
})
