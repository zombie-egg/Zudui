import { z } from 'zod'

import { hasBasicProfile } from '@/lib/onboarding'
import { getProfile, readShared } from '@/lib/server/db'
import { cancelGame, gameFor, inviteGame, moveGame, resignGame, respondGame } from '@/lib/server/gomoku'
import { ONLINE_MS, presenceAt } from '@/lib/server/hall'
import { fail, readJson } from '@/lib/server/http'
import { allow } from '@/lib/server/rate'
import { currentUser } from '@/lib/server/session'

const Id = z.string().regex(/^[0-9a-f]{16}$/)
const ActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('invite'), to: z.string().email().max(120) }),
  z.object({ type: z.literal('respond'), id: Id, accept: z.boolean() }),
  z.object({ type: z.literal('cancel'), id: Id }),
  z.object({ type: z.literal('resign'), id: Id }),
  z.object({ type: z.literal('move'), id: Id, cell: z.number().int() }),
])

// 能进大厅的人才能对弈：资料完整、没被封禁
const member = (email: string) => hasBasicProfile(getProfile(email)) && !readShared().banned.includes(email)
const inHall = (email: string) => Date.now() - presenceAt(email) < ONLINE_MS

export async function GET(req: Request) {
  const me = await currentUser()
  if (!me) return fail('请先登录', 401)
  const id = Id.safeParse(new URL(req.url).searchParams.get('id'))
  const game = id.success ? gameFor(id.data, me.email) : null
  if (!game) return fail('找不到这局棋', 404)
  return Response.json({ ok: true, game }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(req: Request) {
  const me = await currentUser()
  if (!me) return fail('请先登录', 401)
  if (!member(me.email)) return fail('请先完善基础资料', 403)
  if (!allow(`game:${me.email}`, 120, 60e3)) return fail('操作太频繁，请稍后再试', 429)
  const body = await readJson(req, ActionSchema)
  if ('error' in body) return body.error
  const a = body.data
  const r =
    a.type === 'invite'
      ? allow(`game-invite:${me.email}`, 6, 60e3)
        ? inviteGame(me.email, a.to.toLowerCase(), (e) => member(e) && inHall(e))
        : ({ ok: false, error: '邀请太频繁，请稍后再试' } as const)
      : a.type === 'respond' ? respondGame(a.id, me.email, a.accept)
        : a.type === 'cancel' ? cancelGame(a.id, me.email)
          : a.type === 'resign' ? resignGame(a.id, me.email)
            : moveGame(a.id, me.email, a.cell)
  if (!r.ok) return fail(r.error, 400)
  return Response.json(r, { headers: { 'Cache-Control': 'no-store' } })
}
