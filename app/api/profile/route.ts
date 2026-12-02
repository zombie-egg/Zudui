import { z } from 'zod'

import { saveProfileRow } from '@/lib/server/db'
import { fail, readJson } from '@/lib/server/http'
import { currentUser } from '@/lib/server/session'
import { buildState } from '@/lib/server/state'
import { DEFAULT_AVATAR, hasContactInfo } from '@/lib/team'

const short = z.string().trim().max(30).optional()
const tags = z.array(z.string().trim().min(1).max(20)).max(20)

// 头像只接受默认头像或前端压缩过的 JPEG/PNG data URL（约 150KB 以内）
const avatar = z
  .string()
  .max(200_000)
  .refine((v) => v === DEFAULT_AVATAR || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v))
  .optional()

const ProfileSchema = z.object({
  nickname: short,
  avatar,
  school: z.string().trim().min(1).max(30),
  grade: short,
  major: short,
  gender: short,
  mbti: z.enum(['E人', 'I人']).optional(),
  zodiac: short,
  interests: tags,
  nativeLang: short,
  learningLangs: tags,
  langLevel: short,
  games: tags,
})

export async function POST(req: Request) {
  const me = await currentUser()
  if (!me) return fail('请先登录', 401)
  const body = await readJson(req, ProfileSchema)
  if ('error' in body) return body.error
  const p = body.data
  if (hasContactInfo(p.nickname ?? '', p.school, p.grade ?? '', p.major ?? '', ...p.interests, ...p.games)) {
    return fail('个人资料里不能留微信号、QQ、手机号或二维码')
  }
  saveProfileRow(me.email, p)
  return Response.json({ ok: true, state: buildState(me.email) })
}
