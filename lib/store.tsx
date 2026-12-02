'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { hasContactInfo, type Category, type Invite, type Profile } from './team'
import { SEED_INVITES } from './seed'

const KEY = 'zudui:v1'
export const ME = '我'

export type NewInvite = {
  category: Category
  what: string
  where: string
  when: string
  requirement: string
}

type Ctx = {
  ready: boolean
  profile: Profile | null
  saveProfile: (p: Profile) => void
  invites: Invite[]
  publish: (n: NewInvite) => { ok: boolean; error?: string }
  report: (id: string) => string | null
}

const TeamCtx = createContext<Ctx | null>(null)

export function TeamProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [mine, setMine] = useState<Invite[]>([])
  const [banned, setBanned] = useState<string[]>([])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) {
        const d = JSON.parse(raw)
        setProfile(d.profile ?? null)
        setMine(d.mine ?? [])
        setBanned(d.banned ?? [])
      }
    } catch {}
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) return
    try {
      localStorage.setItem(KEY, JSON.stringify({ profile, mine, banned }))
    } catch {}
  }, [ready, profile, mine, banned])

  const invites = useMemo(
    () => [...mine, ...SEED_INVITES].filter((i) => !banned.includes(i.author)),
    [mine, banned],
  )

  const saveProfile = useCallback((p: Profile) => setProfile(p), [])

  const publish = useCallback(
    (n: NewInvite) => {
      if (!profile?.school) return { ok: false, error: '请先填写院校信息' }
      if (!n.what.trim()) return { ok: false, error: '请填写想找什么搭子' }
      if (hasContactInfo(n.what, n.where, n.when, n.requirement)) {
        return { ok: false, error: '组队邀请里不能留微信号、QQ、手机号或二维码，请在私信里再给' }
      }
      const invite: Invite = {
        ...n,
        id: 'm' + Date.now(),
        author: ME,
        school: profile.school,
        profile,
        createdAt: Date.now(),
        joined: 1,
        limit: 2,
      }
      setMine((m) => [invite, ...m])
      return { ok: true }
    },
    [profile],
  )

  // 举报广告：立即封禁作者，其全部邀请下架
  const report = useCallback(
    (id: string) => {
      const target = invites.find((i) => i.id === id)
      if (!target || target.author === ME) return null
      setBanned((b) => (b.includes(target.author) ? b : [...b, target.author]))
      return target.author
    },
    [invites],
  )

  const value = useMemo(
    () => ({ ready, profile, saveProfile, invites, publish, report }),
    [ready, profile, saveProfile, invites, publish, report],
  )
  return <TeamCtx.Provider value={value}>{children}</TeamCtx.Provider>
}

export function useTeam() {
  const c = useContext(TeamCtx)
  if (!c) throw new Error('useTeam must be used inside TeamProvider')
  return c
}
