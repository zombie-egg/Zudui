import { FigureSchema } from '@/lib/figure'
import { getFigure, saveFigure } from '@/lib/server/hall'
import { fail, readJson } from '@/lib/server/http'
import { allow } from '@/lib/server/rate'
import { currentUser } from '@/lib/server/session'

// 读取自己的形象；没有设置过时返回 null
export async function GET() {
  const me = await currentUser()
  if (!me) return fail('请先登录', 401)
  return Response.json({ ok: true, figure: getFigure(me.email) }, { headers: { 'Cache-Control': 'no-store' } })
}

// 保存形象：只接受预制部件的 id，服务端用同一份 schema 校验（裙子仅限女生）
export async function POST(req: Request) {
  const me = await currentUser()
  if (!me) return fail('请先登录', 401)
  if (!allow(`figure:${me.email}`, 30, 60e3)) return fail('操作太频繁，请稍后再试', 429)
  const body = await readJson(req, FigureSchema)
  if ('error' in body) return body.error
  saveFigure(me.email, body.data)
  return Response.json({ ok: true, figure: body.data })
}
