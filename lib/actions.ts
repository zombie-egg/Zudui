import { hasBasicProfile, PROFILE_REQUIREMENTS, publishingRequirement } from './onboarding'
import { activeJoins, hasContactInfo, inviteStatus, type Category, type Invite, type Message, type Profile, type Result, type Shared } from './team'

export type NewInvite = { category: Category; what: string; where: string; when: string; requirement: string; limit?: number }
export type Who = { id: string; name: string; profile: Profile | null }
export type Out = { result: Result; next?: Shared; extra?: string }

const no = (error: string): Out => ({ result: { ok: false, error } })
const note = (to: string, text: string, at: number, i = 0) => ({
  id: `n${at}-${i}-${Math.random().toString(36).slice(2, 6)}`,
  to,
  text,
  at,
  read: false,
})

export const aid = (i: Invite) => i.authorId ?? i.author

// 被封禁用户的邀请全部下架
export function rawInvites(s: Shared): Invite[] {
  return s.mine.filter((i) => !s.banned.includes(aid(i)))
}

export function effectiveInvites(s: Shared): Invite[] {
  const counts = new Map<string, number>()
  for (const entry of activeJoins(s.joinLog)) {
    counts.set(entry.inviteId, (counts.get(entry.inviteId) ?? 0) + 1)
  }
  return rawInvites(s)
    .map((i) => ({
      ...i,
      joined: (i.joined ?? 1) + (counts.get(i.id) ?? 0),
      closed: !!i.closed !== s.closed.includes(i.id),
    }))
    .sort((a, b) => b.createdAt - a.createdAt)
}

export function doPublish(s: Shared, who: Who, n: NewInvite, now = Date.now()): Out {
  if (!who.profile?.school) return no('请先填写院校信息')
  if (s.banned.includes(who.id)) return no('账号已被封禁，不能发布邀请')
  const requiredProfile = publishingRequirement(who.profile)
  if (requiredProfile) return { result: { ok: false, error: PROFILE_REQUIREMENTS[requiredProfile].message, requiredProfile } }
  if (!n.what.trim()) return no('请填写想找什么搭子')
  if (hasContactInfo(n.what, n.where, n.when, n.requirement)) {
    return no('组队邀请里不能留微信号、QQ、手机号或二维码，请在私信里再给')
  }
  const limit = Math.min(10, Math.max(2, Math.floor(Number(n.limit) || 2)))
  const invite: Invite = {
    category: n.category,
    what: n.what.trim(),
    where: n.where.trim(),
    when: n.when.trim(),
    requirement: n.requirement.trim(),
    id: `m${now}`,
    author: who.name,
    authorId: who.id,
    school: who.profile.school,
    profile: { ...who.profile, className: undefined, tagOnboardingDone: undefined },
    createdAt: now,
    joined: 1,
    limit,
  }
  return { result: { ok: true }, next: { ...s, mine: [invite, ...s.mine] } }
}

export function doRelocate(s: Shared, who: Who, id: string, where: string, now = Date.now()): Out {
  const invite = s.mine.find(i => i.id === id && i.authorId === who.id)
  if (!invite || s.banned.includes(who.id)) return no('只能修改自己发布的邀请')
  const value = where.trim()
  if (value.length > 40 || hasContactInfo(invite.what, value, invite.when, invite.requirement)) return no('地点最多 40 字，请勿填写联系方式')
  if (value === invite.where) return { result: { ok: true } }
  const members = activeJoins(s.joinLog).filter(e => e.inviteId === id)
  const notices = members.map((e, k) => note(e.userId, value
    ? '「' + invite.what + '」的碰面地点已改为「' + value + '」'
    : '「' + invite.what + '」已取消原碰面地点，请与发起人确认', now, k))
  return { result: { ok: true }, next: {
    ...s,
    mine: s.mine.map(i => i === invite ? { ...i, where: value } : i),
    notices: [...s.notices, ...notices],
  } }
}

export function doJoin(s: Shared, who: Who, id: string, now = Date.now()): Out {
  if (!who.profile?.school) return no('请先填写院校信息')
  if (!hasBasicProfile(who.profile)) return no(PROFILE_REQUIREMENTS.basic.message)
  if (s.banned.includes(who.id)) return no('账号已被封禁')
  const inv = effectiveInvites(s).find((i) => i.id === id)
  if (!inv) return no('邀请不存在或已下架')
  const owner = aid(inv)
  if (owner === who.id) return no('不能加入自己发起的邀请')
  if (activeJoins(s.joinLog).some((e) => e.inviteId === id && e.userId === who.id)) return no('你已经加入过了')
  const st = inviteStatus(inv)
  if (st === '已结束') return no('该邀请已结束')
  if (st === '已满员') return no('该邀请已满员')
  const limit = inv.limit ?? 2
  const after = (inv.joined ?? 1) + 1
  const ns = [
    note(owner, `${who.name} 加入了你的邀请「${inv.what}」（${after}/${limit}）`, now, 1),
    note(who.id, `你已加入「${inv.what}」，可以私信 ${inv.author} 约定细节`, now, 2),
  ]
  if (after >= limit) ns.push(note(owner, `你的邀请「${inv.what}」已满员`, now, 3))
  return {
    result: { ok: true },
    next: { ...s, joinLog: [...s.joinLog, { inviteId: id, userId: who.id, at: now }], notices: [...s.notices, ...ns] },
  }
}

export function doLeave(s: Shared, who: Who, id: string, now = Date.now()): Out {
  const isMyActiveJoin = (entry: Shared['joinLog'][number]) =>
    entry.inviteId === id && entry.userId === who.id && entry.leftAt === undefined
  // 重试已成功的退出时，不重复通知发起人。
  if (!s.joinLog.some(isMyActiveJoin)) return { result: { ok: true } }

  const joinLog = s.joinLog.map((entry) => isMyActiveJoin(entry) ? { ...entry, leftAt: now } : entry)
  const invite = rawInvites(s).find((i) => i.id === id)
  const notices = invite
    ? [...s.notices, note(aid(invite), `${who.name} 退出了你的组队「${invite.what}」`, now)]
    : s.notices
  return { result: { ok: true }, next: { ...s, joinLog, notices } }
}

export function doToggle(s: Shared, who: Who, id: string, closed?: boolean, now = Date.now()): Out {
  const inv = effectiveInvites(s).find((i) => i.id === id)
  if (!inv || aid(inv) !== who.id) return no('只能管理自己发起的邀请')
  const willClose = closed ?? !inv.closed
  if (willClose === inv.closed) return { result: { ok: true } }
  const members = activeJoins(s.joinLog).filter((e) => e.inviteId === id).map((e) => e.userId)
  const ns = members.map((m, k) => note(m, `你加入的「${inv.what}」已被发起人${willClose ? '结束' : '重新开放'}`, now, k))
  return {
    result: { ok: true },
    next: {
      ...s,
      closed: s.closed.includes(id) ? s.closed.filter((x) => x !== id) : [...s.closed, id],
      notices: [...s.notices, ...ns],
    },
  }
}

export function doRemove(s: Shared, who: Who, id: string): Out {
  if (!s.mine.some((i) => i.id === id && aid(i) === who.id)) return no('只能删除自己发布的邀请')
  return {
    result: { ok: true },
    next: { ...s, mine: s.mine.filter((i) => i.id !== id), joinLog: s.joinLog.filter((e) => e.inviteId !== id) },
  }
}

// 举报广告：立即封禁作者，其全部邀请下架
export function doReport(s: Shared, who: Who, id: string, now = Date.now()): Out {
  const t = effectiveInvites(s).find((i) => i.id === id)
  if (!t) return no('邀请不存在或已下架')
  const tid = aid(t)
  if (tid === who.id) return no('不能举报自己的邀请')
  return {
    result: { ok: true },
    extra: t.author,
    next: {
      ...s,
      banned: s.banned.includes(tid) ? s.banned : [...s.banned, tid],
      notices: [...s.notices, note(who.id, `已举报 ${t.author} 发布广告，其账号已被封禁，全部邀请已下架`, now)],
    },
  }
}

const linkAccepted = '我已同意关联许可，现在可以在「切换账号」里切换到我的账号'
const linkDeclined = '我拒绝了这次关联许可'

function mirrorsMessage(text: string, m: Message) {
  if (m.kind === 'link') return text.endsWith(' 向你发来关联许可，请在私信里处理')
  return text.endsWith(' 给你发来一条私信') ||
    (text.endsWith(' 同意了你的关联许可') && m.text === linkAccepted) ||
    (text.endsWith(' 拒绝了你的关联许可') && m.text === linkDeclined)
}

// 旧版同一次写入的私信和通知共用毫秒时间戳。只在收件人视图隐藏有对应私信的副本。
export function inboxFor(s: Shared, userId: string) {
  const messages = s.messages.filter(m => m.from === userId || m.to === userId)
  const incoming = new Map<number, Message[]>()
  for (const m of messages) {
    if (m.to !== userId) continue
    const group = incoming.get(m.at)
    if (group) group.push(m)
    else incoming.set(m.at, [m])
  }
  const notices = s.notices.filter(n => n.to === userId && !incoming.get(n.at)?.some(m => mirrorsMessage(n.text, m)))
  return { messages, notices }
}

// 私信里可以交换联系方式，所以不做联系方式检查
export function doSend(s: Shared, who: Who, to: string, text: string, now = Date.now()): Out {
  const t = text.trim()
  if (!t) return no('请输入消息内容')
  if (t.length > 500) return no('消息太长，请控制在 500 字以内')
  if (to === who.id) return no('不能给自己发私信')
  if (s.banned.includes(who.id)) return no('账号已被封禁，不能发送私信')
  if (s.banned.includes(to)) return no('对方账号不可用')
  const m = { id: `p${now}-${Math.random().toString(36).slice(2, 6)}`, from: who.id, to, text: t, at: now, read: false }
  return {
    result: { ok: true },
    next: { ...s, messages: [...s.messages, m] },
  }
}

export function doRead(s: Shared, userId: string, peer: string): Shared {
  if (!s.messages.some((m) => m.from === peer && m.to === userId && !m.read)) return s
  return { ...s, messages: s.messages.map((m) => (m.from === peer && m.to === userId ? { ...m, read: true } : m)) }
}

// 关联许可：向对方发一条特殊私信，对方同意后才建立关联
export function doLinkRequest(s: Shared, who: Who, to: string, linked: string[], now = Date.now()): Out {
  if (to === who.id) return no('不能关联当前登录的账号')
  if (linked.includes(to)) return no('已经关联过这个账号了')
  if (s.messages.some((m) => m.kind === 'link' && m.status === 'pending' && ((m.from === who.id && m.to === to) || (m.from === to && m.to === who.id)))) {
    return no('已有一条待处理的关联许可，请等待对方回复')
  }
  const m = {
    id: `p${now}-${Math.random().toString(36).slice(2, 6)}`,
    from: who.id,
    to,
    text: `关联许可：${who.name} 请求与你的账号关联，同意后双方可以互相免密切换账号`,
    at: now,
    read: false,
    kind: 'link' as const,
    status: 'pending' as const,
  }
  return {
    result: { ok: true },
    next: { ...s, messages: [...s.messages, m] },
  }
}

export function doLinkAnswer(s: Shared, who: Who, id: string, accept: boolean, now = Date.now()): Out {
  const m = s.messages.find((x) => x.id === id)
  if (!m || m.kind !== 'link') return no('关联许可不存在')
  if (m.to !== who.id) return no('只有被关联的人才能处理这条许可')
  if (m.status !== 'pending') return no('这条关联许可已经处理过了')
  const reply = {
    id: `p${now}-${Math.random().toString(36).slice(2, 6)}`,
    from: who.id,
    to: m.from,
    text: accept ? linkAccepted : linkDeclined,
    at: now,
    read: false,
  }
  return {
    result: { ok: true },
    extra: m.from,
    next: {
      ...s,
      messages: [...s.messages.map((x) => (x.id === id ? { ...x, status: accept ? ('accepted' as const) : ('declined' as const), read: true } : x)), reply],
    },
  }
}
