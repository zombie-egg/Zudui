import { z } from 'zod'

import { MBTI_TYPES } from '@/lib/onboarding'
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
  nickname: z.string().trim().min(1).max(30),
  avatar: avatar.default(DEFAULT_AVATAR),
  school: z.string().trim().min(1).max(30),
  className: z.string().trim().min(1).max(30),
  grade: z.string().trim().min(1).max(30),
  major: short,
  gender: short,
  mbti: z.enum([...MBTI_TYPES, 'E人', 'I人']).optional(),
  zodiac: short,
  interests: tags,
  nativeLang: short,
  learningLangs: tags,
  langLevel: short,
  games: tags,
  singers: tags.optional(),
  sports: tags.optional(),
  activities: z.string().trim().max(120).optional(),
  tagOnboardingDone: z.boolean().optional(),
})

export async function POST(req: Request) {
  const me = await currentUser()
  if (!me) return fail('请先登录', 401)
  const body = await readJson(req, ProfileSchema)
  if ('error' in body) return body.error
  const p = body.data
  const classText = /^\d+$/.test(p.className) ? '' : p.className
  if (hasContactInfo(p.nickname, p.school, classText, p.grade ?? '', p.major ?? '', p.nativeLang ?? '',
    p.langLevel ?? '', p.activities ?? '', ...p.interests, ...p.games, ...p.learningLangs, ...(p.singers ?? []), ...(p.sports ?? []))) {
    return fail('个人资料里不能留微信号、QQ、手机号或二维码')
  }
  saveProfileRow(me.email, p)
  return Response.json({ ok: true, state: buildState(me.email) })
}
