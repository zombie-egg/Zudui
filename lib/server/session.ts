import { createHash, randomBytes } from 'node:crypto'
import { cookies, headers } from 'next/headers'

import { getDb, getUser } from './db'

const COOKIE = 'zd_session'
const TTL = 30 * 86400e3

const digest = (t: string) => createHash('sha256').update(t).digest('hex')

// 数据库里只存 token 的哈希，数据库泄露也拿不到可用的登录态
export async function startSession(email: string) {
  const token = randomBytes(32).toString('base64url')
  getDb().prepare('INSERT INTO sessions (token, email, expires) VALUES (?, ?, ?)').run(digest(token), email, Date.now() + TTL)
  const h = await headers()
  const secure = h.get('x-forwarded-proto') === 'https'
  const c = await cookies()
  c.set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: TTL / 1000 })
}

export async function endSession() {
  const c = await cookies()
  const t = c.get(COOKIE)?.value
  if (t) getDb().prepare('DELETE FROM sessions WHERE token = ?').run(digest(t))
  c.delete(COOKIE)
}

export async function currentUser(): Promise<{ email: string; name: string } | null> {
  const t = (await cookies()).get(COOKIE)?.value
  if (!t) return null
  const d = getDb()
  const s = d.prepare('SELECT email, expires FROM sessions WHERE token = ?').get(digest(t)) as { email: string; expires: number } | undefined
  if (!s) return null
  if (s.expires < Date.now()) {
    d.prepare('DELETE FROM sessions WHERE token = ?').run(digest(t))
    return null
  }
  const u = getUser(s.email)
  return u ? { email: u.email, name: u.name } : null
}

// 切换到关联账号：替换当前会话对应的账号
export async function switchSession(email: string) {
  await endSession()
  await startSession(email)
}

export async function clientIp(): Promise<string> {
  const h = await headers()
  return h.get('x-real-ip') || h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
}
