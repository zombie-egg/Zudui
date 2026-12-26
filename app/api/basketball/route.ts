import { z } from 'zod'

import { PLAY_STYLES, SHOT_MS } from '@/lib/basketball'
import { hasBasicProfile } from '@/lib/onboarding'
import { basketballDecision, basketballTick, inviteBasketball } from '@/lib/server/basketball'
import { basketballRanks } from '@/lib/server/basketball-ranks'
import { getDb, getProfile, readShared, version } from '@/lib/server/db'
import { ONLINE_MS, presenceAt } from '@/lib/server/hall'
import { fail, readJson } from '@/lib/server/http'
import { allow } from '@/lib/server/rate'
import { currentUser } from '@/lib/server/session'

const Id = z.uuid()
const Motion = z.number().min(-1).max(1)
const Style = z.enum(PLAY_STYLES).optional()
const RequestSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('rankings') }),
  z.object({ type: z.literal('invite'), to: z.email().max(254), style: Style, boost: z.boolean().optional() }),
  z.object({ type: z.literal('accept'), id: Id, style: Style, boost: z.boolean().optional() }),
  z.object({ type: z.literal('decline'), id: Id }),
  z.object({ type: z.literal('leave'), id: Id }),
  z.object({
    type: z.literal('tick'), id: Id, x: Motion, z: Motion,
    motionSeq: z.number().int().nonnegative().optional(),
    input: z.enum(['press', 'release', 'cancel', 'block', 'intercept', 'taunt', 'dash', 'cross', 'between', 'behind', 'dunk']).optional(),
    heldMs: z.number().min(0).max(SHOT_MS * 1.3).optional(),
  }),
])

// 版本变化才重新解析共享数据，避免每个移动包都反序列化全部聊天和邀请。
let banCache: { revision: number; banned: string[] } | undefined
function currentBans() {
  const revision = version()
  if (banCache?.revision !== revision) banCache = { revision, banned: readShared().banned }
  return banCache.banned
}

export async function POST(req: Request) {
  const me = await currentUser()
  if (!me) return fail('请先登录', 401)
  if (!hasBasicProfile(getProfile(me.email))) return fail('请先完善基础资料', 403)
  const banned = currentBans()
  if (banned.includes(me.email)) return fail('账号已被封禁', 403)
  const body = await readJson(req, RequestSchema)
  if ('error' in body) return body.error
  const a = body.data
  if (a.type !== 'tick' && !allow(`basketball:${me.email}`, 30, 60_000)) return fail('操作太频繁，请稍后再试', 429)

  if (a.type === 'rankings') {
    return Response.json({ ok: true, ranks: basketballRanks(getDb(), me.email, banned) },
      { headers: { 'Cache-Control': 'no-store' } })
  }

  if (a.type === 'invite') {
    if (!allow(`basketball-invite:${me.email}`, 8, 60_000)) return fail('邀请太频繁，请稍后再试', 429)
    if (banned.includes(a.to) || !hasBasicProfile(getProfile(a.to)) || Date.now() - presenceAt(a.to) >= ONLINE_MS) {
      return fail('对方暂时不在大厅', 409)
    }
  }

  const result = a.type === 'tick' ? basketballTick(me.email, a.id, { x: a.x, z: a.z }, a.input, a.heldMs, a.motionSeq)
    : a.type === 'invite' ? inviteBasketball(me.email, a.to, a.style, a.boost)
      : basketballDecision(me.email, a.id, a.type, a.type === 'accept' ? a.style : undefined, a.type === 'accept' && a.boost)
  const status = result.ok ? 200 : result.error === '同步太频繁' ? 429 : 409
  return Response.json(result, { status, headers: { 'Cache-Control': 'no-store' } })
}
