import { getProfile } from '@/lib/server/db'
import { currentUser } from '@/lib/server/session'

// 头像图片：地址里带内容哈希，头像一变地址就变，所以可以让浏览器长期缓存
export async function GET(req: Request) {
  if (!(await currentUser())) return new Response(null, { status: 401 })
  const email = new URL(req.url).searchParams.get('u') ?? ''
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(getProfile(email)?.avatar ?? '')
  if (!m) return new Response(null, { status: 404 })
  return new Response(Buffer.from(m[2], 'base64'), {
    headers: { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=31536000, immutable' },
  })
}
