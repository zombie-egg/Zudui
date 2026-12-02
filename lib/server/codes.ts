import { createHash, randomInt, timingSafeEqual } from 'node:crypto'
import nodemailer, { type Transporter } from 'nodemailer'

import { getDb } from './db'

export type Purpose = 'register' | 'login'

const TTL = 10 * 60e3
const COOLDOWN = 60e3
const MAX_ATTEMPTS = 5

const digest = (email: string, code: string) => createHash('sha256').update(`${email}:${code}`).digest()

let transport: Transporter | null = null

function mailer() {
  if (transport) return transport
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS
  if (!user || !pass) throw new Error('SMTP_USER / SMTP_PASS 未配置')
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.qq.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: true,
    auth: { user, pass },
  })
  return transport
}

// 生成 6 位验证码并发邮件；同一邮箱 60 秒内只能发一次。返回剩余冷却秒数（0 表示已发送）
export async function sendCode(email: string, purpose: Purpose): Promise<number> {
  const d = getDb()
  const now = Date.now()
  const prev = d.prepare('SELECT sent_at FROM codes WHERE email = ? AND purpose = ?').get(email, purpose) as { sent_at: number } | undefined
  if (prev && now - prev.sent_at < COOLDOWN) return Math.ceil((COOLDOWN - (now - prev.sent_at)) / 1000)
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const title = purpose === 'register' ? '注册' : '登录'
  if (process.env.SMTP_DRY_RUN === '1') {
    // 本地开发不真的发邮件，验证码打印在服务端日志里
    console.info(`[zudui] ${title}验证码 ${email}: ${code}`)
  } else {
    await mailer().sendMail({
      from: `"黎安校际组队大厅" <${process.env.SMTP_USER}>`,
      to: email,
      subject: `【黎安校际组队大厅】${title}验证码 ${code}`,
      text: `你的${title}验证码是 ${code}，10 分钟内有效。如果不是你本人操作，请忽略这封邮件。`,
      html: `<p>你的${title}验证码是：</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px;color:#ea580c">${code}</p><p>10 分钟内有效。如果不是你本人操作，请忽略这封邮件。</p>`,
    })
  }
  d.prepare(
    'INSERT INTO codes (email, purpose, hash, expires, attempts, sent_at) VALUES (?, ?, ?, ?, 0, ?) ON CONFLICT(email, purpose) DO UPDATE SET hash = excluded.hash, expires = excluded.expires, attempts = 0, sent_at = excluded.sent_at',
  ).run(email, purpose, digest(email, code).toString('hex'), now + TTL, now)
  return 0
}

// 校验验证码：最多试 5 次，成功后作废，不能重复使用
export function checkCode(email: string, purpose: Purpose, code: string): string | null {
  const d = getDb()
  const r = d.prepare('SELECT hash, expires, attempts FROM codes WHERE email = ? AND purpose = ?').get(email, purpose) as
    | { hash: string; expires: number; attempts: number }
    | undefined
  if (!r) return '请先获取验证码'
  if (r.expires < Date.now()) return '验证码已过期，请重新获取'
  if (r.attempts >= MAX_ATTEMPTS) return '验证码错误次数过多，请重新获取'
  const ok = /^\d{6}$/.test(code) && timingSafeEqual(Buffer.from(r.hash, 'hex'), digest(email, code))
  if (!ok) {
    d.prepare('UPDATE codes SET attempts = attempts + 1 WHERE email = ? AND purpose = ?').run(email, purpose)
    return '验证码不正确'
  }
  d.prepare('DELETE FROM codes WHERE email = ? AND purpose = ?').run(email, purpose)
  return null
}
