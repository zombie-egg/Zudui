import { mbtiGroup } from './onboarding'
import { inviteStatus, type Category, type Invite, type Profile } from './team'

// 一键匹配算法。核心原则：先看这张邀请「要做的事」和你的标签有没有关系，再看人合不合得来。
// 旧版拿你的兴趣去比对发起人的兴趣，结果和你毫不相关的邀请（比如你没选考研，却总推考研）
// 只因为发起人也是 E 人、也玩王者荣耀就排到最前面。
export const WEIGHTS = {
  activity: 45, // 邀请要做的事是否命中你的兴趣、游戏、在学语言
  language: 15, // 语言互补：只在语言搭子里算，其他邀请不计这一项
  requirement: 10, // 对方写的搭子要求你满足多少
  people: 15, // 你和发起人的兴趣、游戏、MBTI 有多少相同
  background: 10, // 同校 / 同专业 / 同年级
  fresh: 5, // 邀请越新、剩余名额越多越靠前
} as const

export type Dim = keyof typeof WEIGHTS
export const DIM_LABEL: Record<Dim, string> = {
  activity: '活动契合',
  language: '语言互补',
  requirement: '要求契合',
  people: '人合得来',
  background: '同校同专业',
  fresh: '新鲜度',
}

export type MatchResult = { invite: Invite; score: number; parts: Record<Dim, number>; reasons: string[] }

// 每个标签对应的搭子类型和邀请里可能出现的关键词
const TAG_RULES: Record<string, { cats: Category[]; words: string[] }> = {
  游泳: { cats: ['运动搭子'], words: ['游泳', '自由泳', '蛙泳', '蝶泳', '仰泳', '泳道'] },
  羽毛球: { cats: ['运动搭子'], words: ['羽毛球', '球拍'] },
  跑步: { cats: ['运动搭子'], words: ['跑步', '操场', '配速', '夜跑', '晨跑'] },
  篮球: { cats: ['运动搭子'], words: ['篮球', '打球'] },
  冲浪: { cats: ['运动搭子', '旅行搭子'], words: ['冲浪', '海边', '日月湾'] },
  健身: { cats: ['运动搭子'], words: ['健身', '撸铁', '健身房', '力量训练', '体能', '减脂', '增肌'] },
  吉他: { cats: ['娱乐搭子', '其他搭子'], words: ['吉他', '乐器', '弹唱', '音乐'] },
  考研: { cats: ['考研搭子'], words: ['考研', '真题', '目标院校', '复试'] },
  剧本杀: { cats: ['娱乐搭子'], words: ['剧本杀', '密室'] },
  英语口语: { cats: ['语言搭子'], words: ['口语', '英语', '中英', '纠音'] },
  读书: { cats: ['学习搭子'], words: ['读书', '看书', '阅读', '书单', '读书会'] },
  旅行: { cats: ['旅行搭子'], words: ['旅行', '旅游', '拼车', '出游', '自驾', '周边游'] },
  摄影: { cats: ['其他搭子'], words: ['摄影', '拍照', '照片', '相机', '拍摄', '短片'] },
}

const LANG_WORDS: Record<string, string[]> = {
  英语: ['英语', '中英', '口语', '四六级', '四级', '六级', '雅思', '托福', '单词'],
  日语: ['日语', '日文', 'N1', 'N2', 'N3', 'N4'],
  中文: ['中文', '汉语', '中英', 'HSK'],
  韩语: ['韩语'],
  法语: ['法语'],
  德语: ['德语'],
  西班牙语: ['西班牙语'],
}

const jaccard = (a: string[], b: string[]) => {
  if (!a.length || !b.length) return 0
  const sb = new Set(b)
  return a.filter((x) => sb.has(x)).length / new Set([...a, ...b]).size
}

const GRADES = ['大一', '大二', '大三', '大四', '研一', '研二', '研三']
const LEVELS = ['四级', '六级', 'CET-4', 'CET-6', 'N1', 'N2', 'N3', 'N4', 'N5', 'HSK', '雅思', '托福']
const SOFT = /(也没关系|都行|都可以|不限|无所谓)/

// 这张邀请要做的事和我的标签的关系，按命中的标签种类给分：
// 兴趣标签命中 1，游戏命中 0.8，只是「在学这门语言」命中 0.5（在学英语的人不一定想找英语搭子），
// 都没命中但属于兴趣对应的搭子类型 0.3；命中多个再加分
function activityFit(me: Profile, inv: Invite): [number, string[]] {
  // 只看「找什么搭子」和「要求」，不看地点：地点里的学校名、城市名不代表活动内容
  const text = `${inv.what} ${inv.requirement}`
  const hits: [string, number][] = []
  let sameCat = false
  for (const t of new Set([...me.interests, ...(me.sports ?? []), ...(me.singers ?? [])])) {
    const rule = TAG_RULES[t]
    const words = rule?.words ?? [t]
    if (text.includes(t) || words.some((w) => text.includes(w))) hits.push([t, 1])
    else if (rule?.cats.includes(inv.category)) sameCat = true
  }
  for (const g of me.games) {
    if (text.includes(g)) hits.push([g, 0.8])
    else if (inv.category === '娱乐搭子' && /游戏|开黑|上分/.test(text)) {
      hits.push([`游戏（${g}）`, 0.8])
      break
    }
  }
  if (inv.category === '语言搭子' || inv.category === '学习搭子') {
    for (const l of me.learningLangs) if ((LANG_WORDS[l] ?? [l]).some((w) => text.includes(w))) hits.push([`在学${l}`, 0.5])
  }
  if (!hits.length) return [sameCat ? 0.3 : 0, []]
  const ws = hits.map(([, w]) => w).sort((x, y) => y - x)
  const v = ws[0] + 0.15 * ws.slice(1).reduce((x, y) => x + y, 0)
  return [Math.min(1, v), [...new Set(hits.map(([t]) => t))]]
}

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
    if (mbtiGroup(me.mbti) === mbti) {
      hit++
      ok.push(mbti)
    }
  }
  const grade = GRADES.find((g) => text.includes(g))
  if (grade) {
    total++
    if (me.grade === grade) {
      hit++
      ok.push(grade)
    }
  }
  const level = LEVELS.find((l) => text.toUpperCase().includes(l.toUpperCase()))
  if (level) {
    total++
    const mine = (me.langLevel ?? '').toUpperCase()
    const rank = (s: string) => (/(六级|CET-6)/i.test(s) ? 6 : /(四级|CET-4)/i.test(s) ? 4 : 0)
    if (mine.includes(level.toUpperCase()) || (rank(level) && rank(mine) >= rank(level))) {
      hit++
      ok.push(me.langLevel ?? level)
    }
  }
  if (/同校/.test(text)) {
    total++
    if (me.school === inv.school) {
      hit++
      ok.push('同校')
    }
  }
  return [hit, total, ok]
}

export function matchDetail(me: Profile, inv: Invite, now: number): Omit<MatchResult, 'invite'> {
  const o = inv.profile
  const reasons: string[] = []

  const [activity, hits] = activityFit(me, inv)
  if (hits.length) reasons.push(`命中你的标签：${hits.join('、')}`)

  // 语言互补只对语言类邀请有意义，不再给所有邀请白送分
  let language = 0
  if (inv.category === '语言搭子') {
    if (me.nativeLang && o.learningLangs.includes(me.nativeLang)) {
      language += 0.5
      reasons.push(`对方在学${me.nativeLang}，你可以教`)
    }
    if (o.nativeLang && me.learningLangs.includes(o.nativeLang)) {
      language += 0.5
      reasons.push(`对方母语是${o.nativeLang}，正是你在学的`)
    }
    const same = me.learningLangs.filter((x) => o.learningLangs.includes(x))
    if (!language && same.length) {
      language = 0.5
      reasons.push(`都在学${same.join('、')}`)
    }
  }

  const [hit, total, ok] = checkRequirement(me, inv)
  // 没写可核对的要求时给一半分，写了但完全不满足给 0
  const requirement = total ? hit / total : 0.5
  if (ok.length) reasons.push(`符合要求：${ok.join('、')}`)

  const sharedI = me.interests.filter((x) => o.interests.includes(x))
  const sharedG = me.games.filter((x) => o.games.includes(x))
  const personality = mbtiGroup(me.mbti)
  const people = Math.min(1, 0.6 * jaccard(me.interests, o.interests) + 0.25 * jaccard(me.games, o.games) + (personality && personality === mbtiGroup(o.mbti) ? 0.15 : 0) + (sharedI.length ? 0.2 : 0))
  if (sharedI.length || sharedG.length) reasons.push(`和发起人都喜欢${[...sharedI, ...sharedG].join('、')}`)

  let background = 0
  if (me.school && me.school === inv.school) {
    background += 0.6
    reasons.push('同校')
  }
  if (me.major && me.major === o.major) {
    background += 0.2
    reasons.push('同专业')
  }
  const gi = GRADES.indexOf(me.grade ?? '')
  const go = GRADES.indexOf(o.grade ?? '')
  if (gi >= 0 && go >= 0) background += gi === go ? 0.2 : Math.abs(gi - go) === 1 ? 0.1 : 0

  const days = Math.max(0, (now - inv.createdAt) / 86400e3)
  const left = (inv.limit ?? 2) - (inv.joined ?? 1)
  const fresh = 0.7 * Math.exp(-days / 14) + 0.3 * Math.min(1, left / 3)
  if (days < 2) reasons.push('刚发布')

  const parts: Record<Dim, number> = { activity, language, requirement, people, background, fresh }
  // 语言互补只适用于语言搭子；其他邀请不算这一项，按剩下几项的满分折算成百分制，避免语言类邀请天生多 15 分
  const dims = (Object.keys(WEIGHTS) as Dim[]).filter((k) => k !== 'language' || inv.category === '语言搭子')
  const max = dims.reduce((s, k) => s + WEIGHTS[k], 0)
  let score = (dims.reduce((s, k) => s + WEIGHTS[k] * Math.min(1, parts[k]), 0) / max) * 100
  // 活动和你的标签毫无关系时打对折：人再合得来，你也未必想做这件事
  if (activity === 0) score *= 0.5
  return { score: Math.round(score), parts, reasons }
}

// 只推荐还能加入的邀请：排除自己发的、已加入的、已满员和已结束的
export function recommend(me: Profile, invites: Invite[], now: number, skip: (i: Invite) => boolean): MatchResult[] {
  return invites
    .filter((i) => !skip(i) && inviteStatus(i) === '招募中')
    .map((invite) => ({ invite, ...matchDetail(me, invite, now) }))
    .sort((a, b) => b.score - a.score || b.invite.createdAt - a.invite.createdAt)
}
