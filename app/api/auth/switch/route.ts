import { z } from 'zod'

import { linkedOf } from '@/lib/server/db'
import { fail, readJson } from '@/lib/server/http'
import { currentUser, switchSession } from '@/lib/server/session'

const Schema = z.object({ email: z.string().trim().toLowerCase().email().max(120) })

// 只能切换到已经互相关联（对方同意过）的账号
export async function POST(req: Request) {
  const me = await currentUser()
  if (!me) return fail('请先登录', 401)
  const body = await readJson(req, Schema)
  if ('error' in body) return body.error
  if (!linkedOf(me.email).includes(body.data.email)) return fail('只能切换到已关联的账号', 403)
  await switchSession(body.data.email)
  return Response.json({ ok: true })
}
