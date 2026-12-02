import { inviteStatus, type Invite, type Profile } from './team'

// 一键匹配算法：每个维度算出 0-1 的相似度，再按权重加权成 0-100 的匹配度
export const WEIGHTS = {
  interests: 30, // 兴趣重合（Jaccard 相似度）
  language: 20, // 语言互补：我的母语正是对方在学的，反之亦然
  requirement: 15, // 对方写的搭子要求我满足多少
  games: 10, // 游戏重合
  background: 10, // 同校 / 同专业 / 同年级
  mbti: 5, // MBTI 相同
  fresh: 10, // 邀请越新、剩余名额越多越靠前
} as const

export type Dim = keyof typeof WEIGHTS
export const DIM_LABEL: Record<Dim, string> = {
  interests: '兴趣',
  language: '语言互补',
  requirement: '要求契合',
  games: '游戏',
  background: '背景',
  mbti: 'MBTI',
  fresh: '新鲜度',
}

export type MatchResult = { invite: Invite; score: number; parts: Record<Dim, number>; reasons: string[] }

const jaccard = (a: string[], b: string[]) => {
  if (!a.length || !b.length) return 0
  const sb = new Set(b)
  const inter = a.filter((x) => sb.has(x)).length
  return inter / new Set([...a, ...b]).size
}

const GRADES = ['大一', '大二', '大三', '大四', '研一', '研二', '研三']
const LEVELS = ['四级', '六级', 'CET-4', 'CET-6', 'N1', 'N2', 'N3', 'N4', 'N5', 'HSK', '雅思', '托福']
// 「希望是I人也没关系」这类写法不算硬性要求
const SOFT = /(也没关系|都行|都可以|不限|无所谓)/

// 从对方的要求文字里抽出可以核对的条件，返回 [满足数, 条件数, 满足的条件说明]
function checkRequirement(me: Profile, inv: Invite): [number, number, string[]] {
  const text = inv.requirement ?? ''
  if (!text || SOFT.test(text)) return [0, 0, []]
  let hit = 0
  let total = 0
  const ok: string[] = []
  const mbti = text.match(/[EI]人/)?.[0]
  if (mbti) {
    total++
    if (me.mbti === mbti) { hit++; ok.push(mbti) }
  }
  const grade = GRADES.find((g) => text.includes(g))
  if (grade) {
    total++
    if (me.grade === grade) { hit++; ok.push(grade) }
  }
  const level = LEVELS.find((l) => text.toUpperCase().includes(l.toUpperCase()))
  if (level) {
    total++
    const mine = (me.langLevel ?? '').toUpperCase()
    const rank = (s: string) => (/(六级|CET-6)/i.test(s) ? 6 : /(四级|CET-4)/i.test(s) ? 4 : 0)
    if (mine.includes(level.toUpperCase()) || (rank(level) && rank(mine) >= rank(level))) { hit++; ok.push(me.langLevel ?? level) }
  }
  if (/同校/.test(text)) {
    total++
    if (me.school === inv.school) { hit++; ok.push('同校') }
  }
  const words = [...me.interests, me.major ?? ''].filter((w) => w && text.includes(w))
  if (words.length) { total++; hit++; ok.push(...words) }
  return [hit, total, ok]
}

export function matchDetail(me: Profile, inv: Invite, now: number): Omit<MatchResult, 'invite'> {
  const o = inv.profile
  const reasons: string[] = []

  const sharedI = me.interests.filter((x) => o.interests.includes(x))
  const interests = jaccard(me.interests, o.interests)
  if (sharedI.length) reasons.push(`共同兴趣：${sharedI.join('、')}`)

  let language = 0
  if (me.nativeLang && o.learningLangs.includes(me.nativeLang)) {
    language += 0.5
    reasons.push(`对方在学${me.nativeLang}，你可以教`)
  }
  if (o.nativeLang && me.learningLangs.includes(o.nativeLang)) {
    language += 0.5
    reasons.push(`对方母语是${o.nativeLang}，正是你在学的`)
  }
  const sameLearn = me.learningLangs.filter((x) => o.learningLangs.includes(x))
  if (!language && sameLearn.length) {
    language = 0.4
    reasons.push(`都在学${sameLearn.join('、')}`)
  }

  const [hit, total, ok] = checkRequirement(me, inv)
  // 没写可核对的要求时给中性分，避免要求少的邀请吃亏
  const requirement = total ? hit / total : 0.5
  if (ok.length) reasons.push(`符合要求：${ok.join('、')}`)

  const sharedG = me.games.filter((x) => o.games.includes(x))
  const games = jaccard(me.games, o.games)
  if (sharedG.length) reasons.push(`都玩${sharedG.join('、')}`)

  let background = 0
  if (me.school && me.school === inv.school) { background += 0.5; reasons.push('同校') }
  if (me.major && me.major === o.major) { background += 0.3; reasons.push('同专业') }
  const gi = GRADES.indexOf(me.grade ?? '')
  const go = GRADES.indexOf(o.grade ?? '')
  if (gi >= 0 && go >= 0) background += gi === go ? 0.2 : Math.abs(gi - go) === 1 ? 0.1 : 0

  const mbti = me.mbti && me.mbti === o.mbti ? 1 : 0

  const days = Math.max(0, (now - inv.createdAt) / 86400e3)
  const left = (inv.limit ?? 2) - (inv.joined ?? 1)
  const fresh = 0.7 * Math.exp(-days / 14) + 0.3 * Math.min(1, left / 3)
  if (days < 2) reasons.push('刚发布')

  const parts: Record<Dim, number> = { interests, language, requirement, games, background, mbti, fresh }
  const score = Math.round((Object.keys(WEIGHTS) as Dim[]).reduce((s, k) => s + WEIGHTS[k] * Math.min(1, parts[k]), 0))
  return { score, parts, reasons }
}

// 只推荐还能加入的邀请：排除自己发的、已加入的、已满员和已结束的
export function recommend(me: Profile, invites: Invite[], now: number, skip: (i: Invite) => boolean): MatchResult[] {
  return invites
    .filter((i) => !skip(i) && inviteStatus(i) === '招募中')
    .map((invite) => ({ invite, ...matchDetail(me, invite, now) }))
    .sort((a, b) => b.score - a.score || b.invite.createdAt - a.invite.createdAt)
}
