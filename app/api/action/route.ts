import { ActionSchema, apply } from '@/lib/server/apply'
import { fail, readJson } from '@/lib/server/http'
import { allow } from '@/lib/server/rate'
import { currentUser } from '@/lib/server/session'
import { buildState } from '@/lib/server/state'

export async function POST(req: Request) {
  const me = await currentUser()
  if (!me) return fail('请先登录', 401)
  const body = await readJson(req, ActionSchema)
  if ('error' in body) return body.error
  if (!allow(`action:${me.email}`, 120, 60e3)) return fail('操作太频繁，请稍后再试', 429)
  const o = apply(me.email, body.data)
  return Response.json({ ...o.result, extra: o.extra, state: buildState(me.email) }, { status: o.result.requiredProfile ? 403 : 200 })
}
