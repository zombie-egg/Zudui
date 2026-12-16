import type { Who } from '../actions'
import { hasBasicProfile } from '../onboarding'
import { EMPTY_SHARED, type Profile, type Shared } from '../team'
import { withAvatarUrl } from './avatar'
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
  const me = email ? getUser(email) : undefined
  const self = me ? getProfile(me.email) : null
  if (!me || !hasBasicProfile(self)) {
    return {
      version: version(),
      me: me ? { email: me.email, name: me.name } : null,
      names: {},
      profiles: me && self ? { [me.email]: self } : {},
      shared: EMPTY_SHARED,
      linked: [],
    }
  }
  const s = readShared()
  const profiles = allProfiles()
  for (const [id, profile] of Object.entries(profiles)) {
    if (id !== me.email) profiles[id] = withAvatarUrl(id, { ...profile, className: undefined, tagOnboardingDone: undefined })
  }
  return {
    version: version(),
    me: me ? { email: me.email, name: me.name } : null,
    names: allNames(),
    profiles,
    shared: {
      ...s,
      // 邀请里存的是发布时的资料快照，头像同样换成图片地址
      mine: s.mine.map((i) => ({ ...i, profile: withAvatarUrl(i.authorId ?? i.author, i.profile) })),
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
