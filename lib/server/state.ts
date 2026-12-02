import type { Who } from '../actions'
import type { Profile, Shared } from '../team'
import { allNames, allProfiles, getProfile, getUser, linkedOf, readShared, version } from './db'

export type ClientState = {
  version: number
  me: { email: string; name: string } | null
  names: Record<string, string>
  profiles: Record<string, Profile>
  shared: Shared
  linked: string[]
}

// 发给浏览器的数据：邀请、加入、封禁对所有人可见；私信和通知只给当事人
export function buildState(email: string | null): ClientState {
  const s = readShared()
  const me = email ? getUser(email) : undefined
  return {
    version: version(),
    me: me ? { email: me.email, name: me.name } : null,
    names: allNames(),
    profiles: allProfiles(),
    shared: {
      ...s,
      messages: email ? s.messages.filter((m) => m.from === email || m.to === email) : [],
      notices: email ? s.notices.filter((n) => n.to === email) : [],
    },
    linked: email ? linkedOf(email) : [],
  }
}

export function whoOf(email: string): Who {
  const u = getUser(email)
  const profile = getProfile(email)
  return { id: email, name: profile?.nickname || u?.name || email.split('@')[0], profile }
}

export { readShared }
