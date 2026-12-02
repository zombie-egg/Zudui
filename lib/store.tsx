'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { aid, doJoin, doLinkAnswer, doLinkRequest, doPublish, doRead, doRemove, doReport, doSend, doToggle, effectiveInvites, rawInvites, type NewInvite, type Out, type Who } from './actions'
import { post } from './auth'
import { DEMO_ACCOUNTS } from './demo'
import { DEFAULT_AVATAR, EMPTY_SHARED, buildChart, lobbyStats, type Invite, type Message, type Notice, type Profile, type Result, type Shared } from './team'

export type { NewInvite }

export type PanelName = 'messages' | 'notices' | 'mine' | 'accounts' | 'invite'

// 服务端 /api/state 返回的数据
type ServerState = {
  version: number
  me: { email: string; name: string } | null
  names: Record<string, string>
  profiles: Record<string, Profile>
  shared: Shared
  linked: string[]
}

const EMPTY: ServerState = { version: 0, me: null, names: {}, profiles: {}, shared: EMPTY_SHARED, linked: [] }
const POLL_MS = 5000

type Ctx = {
  ready: boolean
  signedIn: boolean
  userId: string
  userName: string
  nameOf: (id: string) => string
  avatarOf: (id: string) => string
  profile: Profile | null
  saveProfile: (p: Profile) => Promise<Result>
  invites: Invite[]
  myInvites: Invite[]
  isMine: (i: Invite) => boolean
  hasJoined: (i: Invite) => boolean
  membersOf: (id: string) => string[]
  memberIdsOf: (id: string) => string[]
  publish: (n: NewInvite) => Result
  join: (id: string) => Result
  toggleClosed: (id: string) => void
  removeInvite: (id: string) => void
  report: (id: string) => string | null
  messages: Message[]
  sendMessage: (to: string, text: string) => Result
  linked: string[]
  names: Record<string, string>
  requestLink: (to: string) => Result
  answerLink: (id: string, accept: boolean) => Result
  unlink: (email: string) => void
  markThreadRead: (peer: string) => void
  notices: Notice[]
  unread: number
  unreadMessages: number
  markNoticesRead: () => void
  chart: ReturnType<typeof buildChart>
  stats: ReturnType<typeof lobbyStats>
  refresh: () => Promise<void>
  panel: { name: PanelName; peer?: string } | null
  openPanel: (name: PanelName, peer?: string) => void
  closePanel: () => void
}

const TeamCtx = createContext<Ctx | null>(null)

export function TeamProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [st, setSt] = useState<ServerState>(EMPTY)
  const [panel, setPanel] = useState<Ctx['panel']>(null)
  // 当前时间只在浏览器挂载后读取，避免预渲染时读到不稳定的 Date.now()
  const [now, setNow] = useState(0)
  const ver = useRef({ v: 0, me: '' })

  const apply = useCallback((s: ServerState) => {
    ver.current = { v: s.version, me: s.me?.email ?? '' }
    setSt(s)
  }, [])

  // 拉取最新数据：带上版本号，服务端没有变化时不返回整份数据
  const refresh = useCallback(async () => {
    try {
      const q = `v=${ver.current.v}&me=${encodeURIComponent(ver.current.me)}`
      const r = await fetch(`/api/state?${q}`, { cache: 'no-store' })
      if (!r.ok) return
      const j = await r.json()
      if (!j.same) apply(j as ServerState)
    } catch {}
  }, [apply])

  useEffect(() => {
    let alive = true
    refresh().then(() => {
      if (!alive) return
      setNow(Date.now())
      setReady(true)
    })
    const t = setInterval(() => document.visibilityState === 'visible' && refresh(), POLL_MS)
    const onFocus = () => refresh()
    // 登录、退出、切换账号后强制重新拉取
    const onSession = () => {
      ver.current = { v: 0, me: '' }
      setPanel(null)
      refresh()
    }
    window.addEventListener('focus', onFocus)
    window.addEventListener('zudui:session', onSession)
    return () => {
      alive = false
      clearInterval(t)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('zudui:session', onSession)
    }
  }, [refresh])

  const userId = st.me?.email ?? ''
  const signedIn = !!st.me
  const { profiles, names, shared, linked } = st

  const demo = useMemo(() => Object.fromEntries(DEMO_ACCOUNTS.map((d) => [d.id, d])), [])
  const nameOf = useCallback(
    (id: string) => profiles[id]?.nickname || names[id] || demo[id]?.name || id.split('@')[0],
    [profiles, names, demo],
  )
  // 头像：用户自己设定的优先，否则统一用默认头像
  const avatarOf = useCallback((id: string) => profiles[id]?.avatar || DEFAULT_AVATAR, [profiles])
  const profile: Profile | null = userId ? (profiles[userId] ?? null) : null
  const userName = userId ? nameOf(userId) : '未登录'
  const who: Who = useMemo(() => ({ id: userId, name: userName, profile }), [userId, userName, profile])

  const invites = useMemo(() => effectiveInvites(shared), [shared])
  const raw = useMemo(() => rawInvites(shared), [shared])
  const myInvites = useMemo(() => invites.filter((i) => aid(i) === userId), [invites, userId])
  const messages = useMemo(() => shared.messages.filter((m) => m.from === userId || m.to === userId), [shared.messages, userId])
  const notices = useMemo(() => shared.notices.filter((n) => n.to === userId).sort((a, b) => b.at - a.at), [shared.notices, userId])
  const chart = useMemo(() => buildChart(raw, shared.joinLog, 90, now), [raw, shared.joinLog, now])
  const userCount = useMemo(() => Object.values(profiles).filter((p) => p?.school).length, [profiles])
  const stats = useMemo(() => lobbyStats(invites, userCount, now), [invites, userCount, now])

  // 乐观更新：先在本地跑同一份规则立即给出结果，再交给服务端用登录身份重新校验并保存，以服务端返回为准
  const act = useCallback(
    (local: Out, action: Record<string, unknown>): Out => {
      if (!signedIn) return { result: { ok: false, error: '请先登录' } }
      if (!local.result.ok) return local
      if (local.next) setSt((s) => ({ ...s, shared: local.next! }))
      post('/api/action', action).then((r) => {
        if (r.state) apply(r.state as ServerState)
        if (!r.ok) toast.error(r.error ?? '操作失败，请稍后再试')
      })
      return local
    },
    [signedIn, apply],
  )

  const saveProfile = useCallback(
    async (p: Profile): Promise<Result> => {
      const r = await post('/api/profile', p)
      if (r.state) apply(r.state as ServerState)
      return { ok: r.ok, error: r.error }
    },
    [apply],
  )
  const publish = useCallback((n: NewInvite) => act(doPublish(shared, who, n), { type: 'publish', invite: n }).result, [shared, who, act])
  const join = useCallback((id: string) => act(doJoin(shared, who, id), { type: 'join', id }).result, [shared, who, act])
  const toggleClosed = useCallback((id: string) => void act(doToggle(shared, who, id), { type: 'toggle', id }), [shared, who, act])
  const removeInvite = useCallback((id: string) => void act(doRemove(shared, who, id), { type: 'remove', id }), [shared, who, act])
  const report = useCallback(
    (id: string) => {
      const o = act(doReport(shared, who, id), { type: 'report', id })
      return o.result.ok ? (o.extra ?? null) : null
    },
    [shared, who, act],
  )
  const sendMessage = useCallback((to: string, text: string) => act(doSend(shared, who, to, text), { type: 'send', to, text }).result, [shared, who, act])
  const requestLink = useCallback(
    (to: string) => {
      const e = to.trim().toLowerCase()
      return act(doLinkRequest(shared, who, e, linked), { type: 'linkRequest', to: e }).result
    },
    [shared, who, linked, act],
  )
  // 被关联人同意后由服务端建立关联
  const answerLink = useCallback(
    (id: string, accept: boolean) => act(doLinkAnswer(shared, who, id, accept), { type: 'linkAnswer', id, accept }).result,
    [shared, who, act],
  )
  const unlink = useCallback(
    (email: string) => {
      setSt((s) => ({ ...s, linked: s.linked.filter((x) => x !== email) }))
      void act({ result: { ok: true } }, { type: 'unlink', email })
    },
    [act],
  )
  const markThreadRead = useCallback(
    (peer: string) => {
      const next = doRead(shared, userId, peer)
      if (next !== shared) act({ result: { ok: true }, next }, { type: 'read', peer })
    },
    [shared, userId, act],
  )
  const markNoticesRead = useCallback(() => {
    if (!shared.notices.some((n) => n.to === userId && !n.read)) return
    const next = { ...shared, notices: shared.notices.map((n) => (n.to === userId ? { ...n, read: true } : n)) }
    act({ result: { ok: true }, next }, { type: 'readNotices' })
  }, [shared, userId, act])
  const openPanel = useCallback((name: PanelName, peer?: string) => setPanel({ name, peer }), [])
  const closePanel = useCallback(() => setPanel(null), [])

  const value: Ctx = {
    ready,
    signedIn,
    userId,
    userName,
    nameOf,
    avatarOf,
    profile,
    saveProfile,
    invites,
    myInvites,
    isMine: (i) => !!userId && aid(i) === userId,
    hasJoined: (i) => shared.joinLog.some((e) => e.inviteId === i.id && e.userId === userId),
    membersOf: (id) => shared.joinLog.filter((e) => e.inviteId === id).map((e) => nameOf(e.userId)),
    memberIdsOf: (id) => shared.joinLog.filter((e) => e.inviteId === id).map((e) => e.userId),
    publish,
    join,
    toggleClosed,
    removeInvite,
    report,
    messages,
    sendMessage,
    linked,
    names,
    requestLink,
    answerLink,
    unlink,
    markThreadRead,
    notices,
    unread: notices.filter((n) => !n.read).length,
    unreadMessages: messages.filter((m) => m.to === userId && !m.read).length,
    markNoticesRead,
    chart,
    stats,
    refresh,
    panel,
    openPanel,
    closePanel,
  }
  return <TeamCtx.Provider value={value}>{children}</TeamCtx.Provider>
}

export function useTeam() {
  const c = useContext(TeamCtx)
  if (!c) throw new Error('useTeam must be used inside TeamProvider')
  return c
}
