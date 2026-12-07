import { z } from 'zod'

import { hasBasicProfile, PROFILE_REQUIREMENTS } from '@/lib/onboarding'
import { runAssistant } from '@/lib/server/assistant'
import { getProfile } from '@/lib/server/db'
import { fail, readJson } from '@/lib/server/http'
import { allow } from '@/lib/server/rate'
import { currentUser } from '@/lib/server/session'

const Schema = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(2000) }))
    .min(1)
    .max(20),
})

export async function POST(req: Request) {
  const me = await currentUser()
  if (!me) return fail('请先登录', 401)
  const profile = getProfile(me.email)
  if (!hasBasicProfile(profile)) return fail(PROFILE_REQUIREMENTS.basic.message, 403)
  const body = await readJson(req, Schema)
  if ('error' in body) return body.error
  if (!allow(`ai:${me.email}`, 40, 3600e3)) return fail('AI 助手每小时最多 40 次，请稍后再试', 429)
  try {
    const r = await runAssistant({ email: me.email, name: profile?.nickname || me.name, profile }, body.data.messages.slice(-12))
    return Response.json({ ok: true, ...r })
  } catch (e) {
    console.error('[zudui] AI 助手出错', e)
    return fail('AI 助手暂时不可用，请稍后再试', 502)
  }
}
