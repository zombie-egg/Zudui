import { z } from 'zod'

import { checkCode } from '@/lib/server/codes'
import { createUser, getUser, seedOwnerLinks } from '@/lib/server/db'
import { fail, readJson } from '@/lib/server/http'
import { hashPassword } from '@/lib/server/password'
import { startSession } from '@/lib/server/session'
import { hasContactInfo } from '@/lib/team'

const Schema = z.object({
  name: z.string().trim().min(1).max(20),
  email: z.string().trim().toLowerCase().email().max(120),
  password: z.string().min(6).max(72),
  code: z.string().trim().max(6),
})

export async function POST(req: Request) {
  const body = await readJson(req, Schema)
  if ('error' in body) return body.error
  const { name, email, password, code } = body.data
  if (hasContactInfo(name)) return fail('昵称里不能留微信号、QQ、手机号或二维码')
  if (getUser(email)) return fail('该邮箱已经注册过了')
  const err = checkCode(email, 'register', code)
  if (err) return fail(err)
  createUser(email, name, hashPassword(password))
  seedOwnerLinks(email)
  await startSession(email)
  return Response.json({ ok: true })
}
