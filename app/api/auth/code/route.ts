import { z } from 'zod'

import { sendCode } from '@/lib/server/codes'
import { getUser } from '@/lib/server/db'
import { fail, readJson } from '@/lib/server/http'
import { allow } from '@/lib/server/rate'
import { clientIp } from '@/lib/server/session'

const Schema = z.object({ email: z.string().trim().toLowerCase().email().max(120), purpose: z.enum(['register', 'login']) })

export async function POST(req: Request) {
  const body = await readJson(req, Schema)
  if ('error' in body) return body.error
  const { email, purpose } = body.data
  // 同一 IP 每小时最多 10 封，避免被拿来轰炸别人的邮箱
  if (!allow(`code-ip:${await clientIp()}`, 10, 3600e3)) return fail('发送太频繁，请一小时后再试', 429)
  const exists = !!getUser(email)
  if (purpose === 'register' && exists) return fail('该邮箱已经注册过了，请直接登录')
  if (purpose === 'login' && !exists) return fail('该邮箱还没有注册')
  try {
    const wait = await sendCode(email, purpose)
    if (wait) return fail(`请 ${wait} 秒后再获取验证码`, 429)
  } catch (e) {
    console.error('[zudui] 发送验证码失败', e)
    return fail('验证码发送失败，请稍后再试', 502)
  }
  return Response.json({ ok: true })
}
