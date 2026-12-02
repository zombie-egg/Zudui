import { getDb } from './db'

// 固定窗口限流：key 在 windowMs 内最多 max 次，超出返回 false
export function allow(key: string, max: number, windowMs: number): boolean {
  const d = getDb()
  const now = Date.now()
  const r = d.prepare('SELECT count, reset FROM rate WHERE key = ?').get(key) as { count: number; reset: number } | undefined
  if (!r || r.reset < now) {
    d.prepare('INSERT INTO rate (key, count, reset) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, reset = excluded.reset').run(
      key,
      now + windowMs,
    )
    return true
  }
  if (r.count >= max) return false
  d.prepare('UPDATE rate SET count = count + 1 WHERE key = ?').run(key)
  return true
}
