import type { Mbti, ProfileStep } from './onboarding'

export type Profile = {
  nickname?: string
  avatar?: string
  school: string
  className?: string
  grade?: string
  major?: string
  gender?: string
  mbti?: Mbti | 'E人' | 'I人'
  zodiac?: string
  interests: string[]
  nativeLang?: string
  learningLangs: string[]
  langLevel?: string
  games: string[]
  singers?: string[]
  sports?: string[]
  activities?: string
  tagOnboardingDone?: boolean
}

export const CATEGORIES = ['语言搭子', '考研搭子', '运动搭子', '娱乐搭子', '学习搭子', '旅行搭子', '其他搭子', '拼车', '约饭', '拼单'] as const
export type Category = (typeof CATEGORIES)[number]

export type Invite = {
  id: string
  author: string
  authorId?: string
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
export const DEFAULT_AVATAR = '/default-avatar.svg'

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

export type JoinEvent = { inviteId: string; userId: string; at: number; leftAt?: number }

export function activeJoins(log: JoinEvent[]) {
  return log.filter((entry) => entry.leftAt === undefined)
}
// kind 为 link 时是「关联许可」请求，status 记录对方是否同意
export type Message = {
  id: string
  from: string
  to: string
  text: string
  at: number
  read: boolean
  kind?: 'link'
  status?: 'pending' | 'accepted' | 'declined'
}
export type Notice = { id: string; to: string; text: string; at: number; read: boolean }
export type Result = { ok: boolean; error?: string; requiredProfile?: ProfileStep }

// closed 记录状态被翻转过的邀请：发起人结束或重新开放都记在这里
export type Shared = {
  mine: Invite[]
  banned: string[]
  joinLog: JoinEvent[]
  closed: string[]
  messages: Message[]
  notices: Notice[]
}

export const EMPTY_SHARED: Shared = { mine: [], banned: [], joinLog: [], closed: [], messages: [], notices: [] }

const p2 = (n: number) => String(n).padStart(2, '0')
export const ymd = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
}
export const fmtTime = (t: number) => {
  const d = new Date(t)
  return `${d.getMonth() + 1}/${d.getDate()} ${p2(d.getHours())}:${p2(d.getMinutes())}`
}

// 匹配时间：种子邀请里已加入的人按发布后每隔 2 小时一人推算，真实加入取 joinLog
export function matchTimes(raw: Invite[], log: JoinEvent[]): number[] {
  const t: number[] = []
  for (const i of raw) for (let k = 1; k < (i.joined ?? 1); k++) t.push(i.createdAt + k * 2 * 3600e3)
  for (const e of log) t.push(e.at)
  return t
}

// 趋势图数据：desktop 是每天发布的邀请数，mobile 是每天的匹配（加入）数
export function buildChart(raw: Invite[], log: JoinEvent[], days = 90, now = Date.now()) {
  const map = new Map<string, { desktop: number; mobile: number }>()
  for (let d = days - 1; d >= 0; d--) map.set(ymd(now - d * 86400e3), { desktop: 0, mobile: 0 })
  for (const i of raw) {
    const r = map.get(ymd(i.createdAt))
    if (r) r.desktop++
  }
  for (const t of matchTimes(raw, log)) {
    const r = map.get(ymd(t))
    if (r) r.mobile++
  }
  return [...map].map(([date, v]) => ({ date, ...v }))
}

export function lobbyStats(invites: Invite[], userCount: number, now = Date.now()) {
  const day = 86400e3
  const total = invites.length
  const today = invites.filter((i) => now - i.createdAt < day).length
  const recent = invites.filter((i) => now - i.createdAt < 7 * day).length
  const open = invites.filter((i) => inviteStatus(i) === '招募中').length
  const full = invites.filter((i) => inviteStatus(i) === '已满员').length
  const matched = invites.reduce((s, i) => s + Math.max(0, (i.joined ?? 1) - 1), 0)
  const withMatch = invites.filter((i) => (i.joined ?? 1) > 1).length
  const rate = total ? Math.round((withMatch / total) * 1000) / 10 : 0
  return { total, today, recent, open, full, matched, withMatch, rate, userCount }
}
