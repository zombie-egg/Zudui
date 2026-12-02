import { version } from '@/lib/server/db'
import { currentUser } from '@/lib/server/session'
import { buildState } from '@/lib/server/state'

// 轮询接口：带上 ?v=版本号，没有变化时只返回 { same: true }
export async function GET(req: Request) {
  const me = await currentUser()
  const v = Number(new URL(req.url).searchParams.get('v'))
  const email = new URL(req.url).searchParams.get('me')
  if (v && v === version() && (email ?? '') === (me?.email ?? '')) return Response.json({ same: true })
  return Response.json(buildState(me?.email ?? null), { headers: { 'Cache-Control': 'no-store' } })
}
