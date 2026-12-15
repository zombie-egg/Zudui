'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { aid, doLinkAnswer, doLinkRequest, doRead, doSend, effectiveInvites, rawInvites, type NewInvite, type Out, type Who } from './actions'
import { post } from './auth'
import { DEMO_ACCOUNTS } from './demo'
import { PROFILE_REQUIREMENTS, publishingRequirement } from './onboarding'
import { DEFAULT_AVATAR, EMPTY_SHARED, activeJoins, buildChart, lobbyStats, type Invite, type Message, type Notice, type Profile, type Result, type Shared } from './team'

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
  now: number
  signedIn: boolean
  userId: string
  userName: string
  nameOf: (id: string) => string
  avatarOf: (id: string) => string
  profile: Profile | null
  saveProfile: (p: Profile) => Promise<Result>
  invites: Invite[]
  myInvites: Invite[]
  joinedInvites: Invite[]
  isMine: (i: Invite) => boolean
  hasJoined: (i: Invite) => boolean
  membersOf: (id: string) => string[]
  memberIdsOf: (id: string) => string[]
  publish: (n: NewInvite) => Promise<Result>
  join: (id: string) => Promise<Result>
  leave: (id: string) => Promise<Result>
  relocate: (id: string, where: string) => Promise<Result>
  setInviteClosed: (id: string, closed: boolean) => Promise<Result>
  removeInvite: (id: string) => Promise<Result>
  report: (id: string) => Promise<Result>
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
  const router = useRouter()
  const [ready, setReady] = useState(false)
  const [st, setSt] = useState<ServerState>(EMPTY)
  const [panel, setPanel] = useState<Ctx['panel']>(null)
  // 当前时间只在浏览器挂载后读取，避免预渲染时读到不稳定的 Date.now()
  const [now, setNow] = useState(0)
  const ver = useRef({ v: 0, me: '' })
  const session = useRef(0)

  const apply = useCallback((s: ServerState, fromSession: number) => {
    const me = s.me?.email ?? ''
    if (fromSession !== session.current || (me === ver.current.me && s.version < ver.current.v)) return
    ver.current = { v: s.version, me }
    setSt(s)
  }, [])

  // 拉取最新数据：带上版本号，服务端没有变化时不返回整份数据
  const refresh = useCallback(async () => {
    const fromSession = session.current
    try {
      const q = `v=${ver.current.v}&me=${encodeURIComponent(ver.current.me)}`
      const r = await fetch(`/api/state?${q}`, { cache: 'no-store' })
      if (!r.ok) return
      const j = await r.json()
      if (!j.same) apply(j as ServerState, fromSession)
    } catch {}
  }, [apply])

  useEffect(() => {
    let alive = true
    refresh().then(() => {
      if (!alive) return
      setNow(Date.now())
      setReady(true)
    })
    const onFocus = () => {
      setNow(Date.now())
      void refresh()
    }
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') onFocus()
    }, POLL_MS)
    // 登录、退出、切换账号后强制重新拉取
    const onSession = () => {
      session.current += 1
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
  const activeMemberships = useMemo(() => activeJoins(shared.joinLog), [shared.joinLog])
  const joinedIds = useMemo(
    () => new Set(activeMemberships.filter((entry) => entry.userId === userId).map((entry) => entry.inviteId)),
    [activeMemberships, userId],
  )
  const joinedInvites = useMemo(() => invites.filter((i) => joinedIds.has(i.id)), [invites, joinedIds])
  const messages = useMemo(() => shared.messages.filter((m) => m.from === userId || m.to === userId), [shared.messages, userId])
  const notices = useMemo(() => shared.notices.filter((n) => n.to === userId).sort((a, b) => b.at - a.at), [shared.notices, userId])
  const chart = useMemo(() => buildChart(raw, shared.joinLog, 90, now), [raw, shared.joinLog, now])
  const userCount = useMemo(() => Object.values(profiles).filter((p) => p?.school).length, [profiles])
  const stats = useMemo(() => lobbyStats(invites, userCount, now), [invites, userCount, now])

  // 乐观更新：先在本地跑同一份规则立即给出结果，再交给服务端用登录身份重新校验并保存，以服务端返回为准
  const act = useCallback(
    (local: Out, action: Record<string, unknown>): Out => {
      if (!signedIn) return { result: { ok: false, error: '请先登录' } }
      if (!local.result.ok) {
        if (local.result.requiredProfile) router.push(PROFILE_REQUIREMENTS[local.result.requiredProfile].path)
        return local
      }
      if (local.next) setSt((s) => ({ ...s, shared: local.next! }))
      const fromSession = session.current
      post('/api/action', action).then((r) => {
        if (fromSession !== session.current) return
        if (r.state) apply(r.state as ServerState, fromSession)
        if (!r.ok) {
          toast.error(r.error ?? '操作失败，请稍后再试')
          if (r.requiredProfile === 'basic' || r.requiredProfile === 'tags') router.push(PROFILE_REQUIREMENTS[r.requiredProfile].path)
        }
      })
      return local
    },
    [signedIn, apply, router],
  )

  const saveProfile = useCallback(
    async (p: Profile): Promise<Result> => {
      const fromSession = session.current
      const r = await post('/api/profile', p)
      if (r.state) apply(r.state as ServerState, fromSession)
      return { ok: r.ok, error: r.error }
    },
    [apply],
  )
  const updateInvite = useCallback(async (
    action: { type: 'join' | 'leave' | 'remove' | 'report'; id: string } | { type: 'relocate'; id: string; where: string } | { type: 'toggle'; id: string; closed: boolean } | { type: 'publish'; invite: NewInvite },
  ): Promise<Result> => {
    if (!ver.current.me) return { ok: false, error: '请先登录' }
    const fromSession = session.current
    const r = await post('/api/action', action)
    if (fromSession !== session.current) return { ok: false, error: '账号已切换，请重试' }
    if (r.state) apply(r.state as ServerState, fromSession)
    const requiredProfile = r.requiredProfile === 'basic' || r.requiredProfile === 'tags' ? r.requiredProfile : undefined
    if (requiredProfile) router.push(PROFILE_REQUIREMENTS[requiredProfile].path)
    return { ok: r.ok, error: r.error, requiredProfile }
  }, [apply, router])
  const publish = useCallback((invite: NewInvite): Promise<Result> => {
    const requiredProfile = publishingRequirement(profile)
    if (!requiredProfile) return updateInvite({ type: 'publish', invite })
    const { path, message } = PROFILE_REQUIREMENTS[requiredProfile]
    router.push(path)
    return Promise.resolve({ ok: false, error: message, requiredProfile })
  }, [profile, router, updateInvite])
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
    now,
    signedIn,
    userId,
    userName,
    nameOf,
    avatarOf,
    profile,
    saveProfile,
    invites,
    myInvites,
    joinedInvites,
    isMine: (i) => !!userId && aid(i) === userId,
    hasJoined: (i) => joinedIds.has(i.id),
    membersOf: (id) => activeMemberships.filter((e) => e.inviteId === id).map((e) => nameOf(e.userId)),
    memberIdsOf: (id) => activeMemberships.filter((e) => e.inviteId === id).map((e) => e.userId),
    publish,
    join: (id) => updateInvite({ type: 'join', id }),
    leave: (id) => updateInvite({ type: 'leave', id }),
    relocate: (id, where) => updateInvite({ type: 'relocate', id, where }),
    setInviteClosed: (id, closed) => updateInvite({ type: 'toggle', id, closed }),
    removeInvite: (id) => updateInvite({ type: 'remove', id }),
    report: (id) => updateInvite({ type: 'report', id }),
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
