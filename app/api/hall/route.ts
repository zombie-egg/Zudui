import { z } from 'zod'

import { isEmote } from '@/lib/emoji'
import { WORLD } from '@/lib/hall-zones'
import { hasBasicProfile } from '@/lib/onboarding'
import { getProfile, readShared } from '@/lib/server/db'
import { currentGame } from '@/lib/server/gomoku'
import { hallSnapshot, leaveHall, savePresence } from '@/lib/server/hall'
import { fail, readJson } from '@/lib/server/http'
import { allow } from '@/lib/server/rate'
import { currentUser } from '@/lib/server/session'


const MoveSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('move'), x: z.number().finite(), z: z.number().finite(), dir: z.number().finite(), emote: z.string().max(16).refine(isEmote).optional() }),
  z.object({ type: z.literal('leave') }),
])

async function member() {
  const me = await currentUser()
  if (!me) return { error: fail('请先登录', 401) }
  if (!hasBasicProfile(getProfile(me.email))) return { error: fail('请先完善基础资料', 403) }
  if (readShared().banned.includes(me.email)) return { error: fail('账号已被封禁', 403) }
  return { me }
}

// 大厅快照：所有已注册同学的公开资料、形象和位置
export async function GET() {
  const m = await member()
  if ('error' in m) return m.error
  return Response.json({ ok: true, ...hallSnapshot(m.me.email), game: currentGame(m.me.email) }, { headers: { 'Cache-Control': 'no-store' } })
}

// 上报自己的位置（约每 0.5 秒一次）并取回最新快照，或离开大厅；坐标被限制在大厅范围内
export async function POST(req: Request) {
  const m = await member()
  if ('error' in m) return m.error
  if (!allow(`hall:${m.me.email}`, 400, 60e3)) return fail('操作太频繁，请稍后再试', 429)
  const body = await readJson(req, MoveSchema)
  if ('error' in body) return body.error
  const a = body.data
  if (a.type === 'leave') {
    leaveHall(m.me.email)
    return Response.json({ ok: true })
  }
  const x = Math.max(WORLD.minX, Math.min(WORLD.maxX, a.x))
  const zz = Math.max(WORLD.minZ, Math.min(WORLD.maxZ, a.z))
  savePresence(m.me.email, x, zz, a.dir, a.emote)
  return Response.json({ ok: true, ...hallSnapshot(m.me.email), game: currentGame(m.me.email) }, { headers: { 'Cache-Control': 'no-store' } })
}
