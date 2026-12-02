import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

// scrypt 加盐哈希，格式 scrypt$盐$哈希
export function hashPassword(pw: string): string {
  const salt = randomBytes(16).toString('hex')
  return `scrypt$${salt}$${scryptSync(pw, salt, 32).toString('hex')}`
}

export function checkPassword(pw: string, stored: string): boolean {
  const [kind, salt, hex] = stored.split('$')
  if (kind !== 'scrypt' || !salt || !hex) return false
  const a = Buffer.from(hex, 'hex')
  const b = scryptSync(pw, salt, a.length)
  return a.length === b.length && timingSafeEqual(a, b)
}
