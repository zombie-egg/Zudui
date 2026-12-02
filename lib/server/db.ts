import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import { DEMO_ACCOUNTS } from '../demo'
import { EMPTY_SHARED, type Profile, type Shared } from '../team'
import { hashPassword } from './password'

// 服务端唯一的数据入口：SQLite 单文件，目录由 DATA_DIR 决定（生产环境是 /var/lib/zudui）
let db: DatabaseSync | null = null

export function getDb(): DatabaseSync {
  if (db) return db
  const dir = process.env.DATA_DIR || path.join(process.cwd(), '.data')
  mkdirSync(dir, { recursive: true })
  const d = new DatabaseSync(path.join(dir, 'zudui.db'))
  d.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;')
  d.exec(`
    CREATE TABLE IF NOT EXISTS users (email TEXT PRIMARY KEY, name TEXT NOT NULL, hash TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS profiles (email TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS links (a TEXT NOT NULL, b TEXT NOT NULL, PRIMARY KEY (a, b));
    CREATE TABLE IF NOT EXISTS codes (email TEXT NOT NULL, purpose TEXT NOT NULL, hash TEXT NOT NULL, expires INTEGER NOT NULL, attempts INTEGER NOT NULL, sent_at INTEGER NOT NULL, PRIMARY KEY (email, purpose));
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, email TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS rate (key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset INTEGER NOT NULL);
  `)
  db = d
  seed(d)
  return d
}

// 演示账号：配置了 DEMO_PASSWORD 就用它（本地开发），否则用随机密码，只能通过「关联账号」切换进去
function seed(d: DatabaseSync) {
  const pw = process.env.DEMO_PASSWORD
  const insertUser = d.prepare('INSERT OR IGNORE INTO users (email, name, hash, created_at) VALUES (?, ?, ?, ?)')
  const insertProfile = d.prepare('INSERT OR IGNORE INTO profiles (email, data) VALUES (?, ?)')
  const setHash = d.prepare('UPDATE users SET hash = ? WHERE email = ?')
  for (const a of DEMO_ACCOUNTS) {
    insertUser.run(a.id, a.name, hashPassword(pw || crypto.randomUUID()), Date.now())
    insertProfile.run(a.id, JSON.stringify(a.profile))
    if (pw) setHash.run(hashPassword(pw), a.id)
  }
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

// 站长邮箱（环境变量 OWNER_EMAILS，逗号分隔）首次注册或登录时自动关联全部演示账号，只做一次
export function seedOwnerLinks(email: string) {
  const owners = (process.env.OWNER_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
  if (!owners.includes(email)) return
  const key = `owner-linked:${email}`
  tx((d) => {
    if (d.prepare('SELECT 1 FROM kv WHERE key = ?').get(key)) return
    for (const a of DEMO_ACCOUNTS) linkPair(email, a.id, d)
    d.prepare('INSERT INTO kv (key, value) VALUES (?, ?)').run(key, '1')
  })
}
