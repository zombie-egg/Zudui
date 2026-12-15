import { z } from 'zod'

import { doJoin, doLeave, doLinkAnswer, doLinkRequest, doPublish, doRead, doRelocate, doRemove, doReport, doSend, doToggle, type Out } from '../actions'
import { hasBasicProfile, PROFILE_REQUIREMENTS } from '../onboarding'
import { CATEGORIES, type Shared } from '../team'
import { getUser, linkedOf, linkPair, readShared, tx, unlinkPair, writeShared } from './db'
import { whoOf } from './state'

const id = z.string().min(1).max(64)
const email = z.string().trim().toLowerCase().email().max(120)

export const NewInviteSchema = z.object({
  category: z.enum(CATEGORIES),
  what: z.string().max(60),
  where: z.string().max(40),
  when: z.string().max(40),
  requirement: z.string().max(120),
  limit: z.number().int().min(2).max(10).optional(),
})

// 浏览器能发起的全部操作；每个操作都在服务端用登录用户的身份重新校验
export const ActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('publish'), invite: NewInviteSchema }),
  z.object({ type: z.literal('join'), id }),
  z.object({ type: z.literal('leave'), id }),
  z.object({ type: z.literal('relocate'), id, where: z.string().max(40) }),
  z.object({ type: z.literal('toggle'), id, closed: z.boolean().optional() }),
  z.object({ type: z.literal('remove'), id }),
  z.object({ type: z.literal('report'), id }),
  z.object({ type: z.literal('send'), to: email, text: z.string().max(500) }),
  z.object({ type: z.literal('read'), peer: z.string().max(120) }),
  z.object({ type: z.literal('readNotices') }),
  z.object({ type: z.literal('linkRequest'), to: email }),
  z.object({ type: z.literal('linkAnswer'), id, accept: z.boolean() }),
  z.object({ type: z.literal('unlink'), email }),
])

export type Action = z.infer<typeof ActionSchema>

export function apply(me: string, a: Action): Out {
  return tx((d) => {
    const who = whoOf(me)
    if (!hasBasicProfile(who.profile)) {
      return { result: { ok: false, error: PROFILE_REQUIREMENTS.basic.message, requiredProfile: 'basic' } }
    }
    if (a.type === 'unlink') {
      unlinkPair(me, a.email)
      return { result: { ok: true } }
    }
    const s = readShared(d)
    let o: Out
    switch (a.type) {
      case 'publish':
        o = doPublish(s, who, a.invite)
        break
      case 'join':
        o = doJoin(s, who, a.id)
        break
      case 'leave':
        o = doLeave(s, who, a.id)
        break
      case 'relocate':
        o = doRelocate(s, who, a.id, a.where)
        break
      case 'toggle':
        o = doToggle(s, who, a.id, a.closed)
        break
      case 'remove':
        o = doRemove(s, who, a.id)
        break
      case 'report':
        o = doReport(s, who, a.id)
        break
      case 'send':
        o = getUser(a.to) ? doSend(s, who, a.to, a.text) : { result: { ok: false, error: '对方账号不存在' } }
        break
      case 'read':
        o = { result: { ok: true }, next: doRead(s, me, a.peer) }
        break
      case 'readNotices':
        o = { result: { ok: true }, next: markNotices(s, me) }
        break
      case 'linkRequest':
        o = getUser(a.to) ? doLinkRequest(s, who, a.to, linkedOf(me)) : { result: { ok: false, error: '该账号还没有注册' } }
        break
      case 'linkAnswer':
        o = doLinkAnswer(s, who, a.id, a.accept)
        // 被关联人同意后才真正建立关联
        if (o.result.ok && a.accept && o.extra) linkPair(me, o.extra, d)
        break
    }
    if (o.result.ok && o.next && o.next !== s) writeShared(o.next, d)
    return o
  })
}

function markNotices(s: Shared, me: string): Shared {
  if (!s.notices.some((n) => n.to === me && !n.read)) return s
  return { ...s, notices: s.notices.map((n) => (n.to === me ? { ...n, read: true } : n)) }
}
