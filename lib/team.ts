export type Profile = {
  nickname?: string
  avatar?: string
  school: string
  grade?: string
  major?: string
  gender?: string
  mbti?: 'E人' | 'I人'
  zodiac?: string
  interests: string[]
  nativeLang?: string
  learningLangs: string[]
  langLevel?: string
  games: string[]
}

export const CATEGORIES = ['语言搭子', '考研搭子', '运动搭子', '娱乐搭子', '学习搭子', '旅行搭子'] as const
export type Category = (typeof CATEGORIES)[number]

export type Invite = {
  id: string
  author: string
  school: string
  category: Category
  what: string
  where: string
  when: string
  requirement: string
  profile: Profile
  createdAt: number
  joined?: number
  limit?: number
  closed?: boolean
}

// 邀请的业务状态：发起人关闭为已结束，已加入人数达到上限为已满员，其余为招募中
export function inviteStatus(i: Pick<Invite, 'joined' | 'limit' | 'closed'>): '招募中' | '已满员' | '已结束' {
  if (i.closed) return '已结束'
  return (i.joined ?? 1) >= (i.limit ?? 2) ? '已满员' : '招募中'
}

// 每个人的默认头像
export const DEFAULT_AVATAR =
  'https://cdn.21st.dev/assets/localized/dcbd1f440d0c95b1438a854dca3e23c7171ca4703e6d58ee91e98c159b1874c6.png'

export const DISCLAIMER =
  '交友需谨慎，请勿涉及金钱交易，初次见面请选择公共场合。平台仅提供信息匹配服务。'

// 组队邀请内禁止出现微信号、QQ、手机号、二维码、外链；联系方式只能在私信中交换
const CONTACT_PATTERNS: RegExp[] = [
  /(微信|威信|薇信|vx|v信|wx|wechat|weixin|加v|加我)/i,
  /(qq|扣扣)[:：]?\d{5,}/i,
  /\d{6,}/,
  /(二维码|扫码|扫一扫)/,
  /(https?:\/\/|www\.)/i,
]

export function hasContactInfo(...texts: string[]): boolean {
  const t = texts.join(' ').replace(/\s+/g, '')
  return CONTACT_PATTERNS.some((r) => r.test(t))
}

function overlap(a: string[], b: string[]): number {
  const set = new Set(b)
  return a.filter((x) => set.has(x)).length
}

// 匹配度 0-100：兴趣最重，其次游戏、语言互补，再到学校/专业/MBTI/年级
export function matchScore(me: Profile, other: Profile): number {
  const max = 3 * 4 + 2 * 3 + 3 * 2 + 2 + 1 + 1 + 1
  let s = 0
  s += 3 * Math.min(overlap(me.interests, other.interests), 4)
  s += 2 * Math.min(overlap(me.games, other.games), 3)
  if (me.nativeLang && other.learningLangs.includes(me.nativeLang)) s += 3
  if (other.nativeLang && me.learningLangs.includes(other.nativeLang)) s += 3
  if (me.school && me.school === other.school) s += 2
  if (me.major && me.major === other.major) s += 1
  if (me.mbti && me.mbti === other.mbti) s += 1
  if (me.grade && me.grade === other.grade) s += 1
  return Math.round((s / max) * 100)
}

export function rankInvites(me: Profile, invites: Invite[]) {
  return invites
    .map((i) => ({ invite: i, score: matchScore(me, i.profile) }))
    .sort((a, b) => b.score - a.score)
}
