import { z } from 'zod'

import { checkCode } from '@/lib/server/codes'
import { getUser, seedOwnerLinks } from '@/lib/server/db'
import { fail, readJson } from '@/lib/server/http'
import { checkPassword } from '@/lib/server/password'
import { allow } from '@/lib/server/rate'
import { clientIp, startSession } from '@/lib/server/session'

// 两种登录方式：邮箱 + 密码，或邮箱 + 验证码
const Schema = z.union([
  z.object({ email: z.string().trim().toLowerCase().email().max(120), password: z.string().min(1).max(72) }),
  z.object({ email: z.string().trim().toLowerCase().email().max(120), code: z.string().trim().max(6) }),
])

export async function POST(req: Request) {
  const body = await readJson(req, Schema)
  if ('error' in body) return body.error
  const { email } = body.data
  if (!allow(`login-ip:${await clientIp()}`, 30, 15 * 60e3) || !allow(`login:${email}`, 10, 15 * 60e3)) {
    return fail('尝试次数过多，请 15 分钟后再试', 429)
  }
  const u = getUser(email)
  if ('password' in body.data) {
    if (!u || !checkPassword(body.data.password, u.hash)) return fail('邮箱或密码不正确')
  } else {
    if (!u) return fail('该邮箱还没有注册')
    const err = checkCode(email, 'login', body.data.code)
    if (err) return fail(err)
  }
  seedOwnerLinks(email)
  await startSession(email)
  return Response.json({ ok: true })
}
