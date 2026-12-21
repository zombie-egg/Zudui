import { mkdirSync, mkdtempSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import { EMPTY_SHARED, type Profile, type Shared } from '../team'
import { purgeDemo } from './purge-demo'

// 服务端唯一的数据入口：SQLite 单文件，目录由 DATA_DIR 决定（生产环境是 /var/lib/zudui）
let db: DatabaseSync | null = null

export function getDb(): DatabaseSync {
  if (db) return db
  const dir = process.env.DATA_DIR || path.join(process.cwd(), '.data')
  mkdirSync(dir, { recursive: true })
  const d = new DatabaseSync(path.join(dir, 'zudui.db'))
  d.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;')
  // 在已有数据库首次增加战绩表之前，用 SQLite 一致性快照保留原数据。
  const hasTable = d.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?")
  if (hasTable.get('users') && !hasTable.get('basketball_power')) {
    const backup = mkdtempSync(path.join(dir, 'pre-basketball-ranks-'))
    d.prepare('VACUUM INTO ?').run(path.join(backup, 'zudui.db'))
  }
  d.exec(`
    CREATE TABLE IF NOT EXISTS users (email TEXT PRIMARY KEY, name TEXT NOT NULL, hash TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS profiles (email TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS links (a TEXT NOT NULL, b TEXT NOT NULL, PRIMARY KEY (a, b));
    CREATE TABLE IF NOT EXISTS codes (email TEXT NOT NULL, purpose TEXT NOT NULL, hash TEXT NOT NULL, expires INTEGER NOT NULL, attempts INTEGER NOT NULL, sent_at INTEGER NOT NULL, PRIMARY KEY (email, purpose));
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, email TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS basketball_results (match_id TEXT PRIMARY KEY, winner TEXT NOT NULL, loser TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS basketball_power (
      email TEXT NOT NULL, style TEXT NOT NULL, points INTEGER NOT NULL CHECK(points>=0),
      wins INTEGER NOT NULL, games INTEGER NOT NULL, PRIMARY KEY(email,style)
    );
    CREATE TABLE IF NOT EXISTS rate (key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset INTEGER NOT NULL);
  `)
  seed(d)
  purgeDemo(d, dir)
  db = d
  return d
}

function seed(d: DatabaseSync) {
  d.prepare("INSERT OR IGNORE INTO kv (key, value) VALUES ('shared', ?)").run(JSON.stringify(EMPTY_SHARED))
  d.prepare("INSERT OR IGNORE INTO kv (key, value) VALUES ('version', '1')").run()
}

// 写操作放在同一个事务里，避免两个请求同时改共享数据时互相覆盖
export function tx<T>(fn: (d: DatabaseSync) => T): T {
  const d = getDb()
  d.exec('BEGIN IMMEDIATE')
  try {
    const r = fn(d)
    d.exec('COMMIT')
    return r
  } catch (e) {
    d.exec('ROLLBACK')
    throw e
  }
}

// 每次数据变化版本号 +1，客户端轮询时版本没变就不用重新下载
export function bump(d: DatabaseSync = getDb()) {
  d.prepare("UPDATE kv SET value = CAST(value AS INTEGER) + 1 WHERE key = 'version'").run()
}

export function version(): number {
  const r = getDb().prepare("SELECT value FROM kv WHERE key = 'version'").get() as { value: string } | undefined
  return Number(r?.value ?? 1)
}

export function readShared(d: DatabaseSync = getDb()): Shared {
  const r = d.prepare("SELECT value FROM kv WHERE key = 'shared'").get() as { value: string } | undefined
  return { ...EMPTY_SHARED, ...(r ? JSON.parse(r.value) : {}) }
}

export function writeShared(s: Shared, d: DatabaseSync = getDb()) {
  d.prepare("UPDATE kv SET value = ? WHERE key = 'shared'").run(JSON.stringify(s))
  bump(d)
}

type UserRow = { email: string; name: string; hash: string }

export function getUser(email: string): UserRow | undefined {
  return getDb().prepare('SELECT email, name, hash FROM users WHERE email = ?').get(email) as UserRow | undefined
}

export function createUser(email: string, name: string, hash: string) {
  const d = getDb()
  d.prepare('INSERT INTO users (email, name, hash, created_at) VALUES (?, ?, ?, ?)').run(email, name, hash, Date.now())
  bump(d)
}

export function allNames(): Record<string, string> {
  const rows = getDb().prepare('SELECT email, name FROM users').all() as { email: string; name: string }[]
  return Object.fromEntries(rows.map((r) => [r.email, r.name]))
}

export function allProfiles(): Record<string, Profile> {
  const rows = getDb().prepare('SELECT email, data FROM profiles').all() as { email: string; data: string }[]
  return Object.fromEntries(rows.map((r) => [r.email, JSON.parse(r.data) as Profile]))
}

export function getProfile(email: string): Profile | null {
  const r = getDb().prepare('SELECT data FROM profiles WHERE email = ?').get(email) as { data: string } | undefined
  return r ? (JSON.parse(r.data) as Profile) : null
}

export function saveProfileRow(email: string, p: Profile) {
  const d = getDb()
  d.prepare('INSERT INTO profiles (email, data) VALUES (?, ?) ON CONFLICT(email) DO UPDATE SET data = excluded.data').run(email, JSON.stringify(p))
  bump(d)
}

export function linkedOf(email: string): string[] {
  return (getDb().prepare('SELECT b FROM links WHERE a = ?').all(email) as { b: string }[]).map((r) => r.b)
}

export function linkPair(a: string, b: string, d: DatabaseSync = getDb()) {
  if (a === b) return
  const ins = d.prepare('INSERT OR IGNORE INTO links (a, b) VALUES (?, ?)')
  ins.run(a, b)
  ins.run(b, a)
  bump(d)
}

export function unlinkPair(a: string, b: string) {
  const d = getDb()
  d.prepare('DELETE FROM links WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)').run(a, b, b, a)
  bump(d)
}
