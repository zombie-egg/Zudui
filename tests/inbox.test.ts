import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { doLinkAnswer, doLinkRequest, doRead, doSend, inboxFor } from '../lib/actions'
import { EMPTY_SHARED, type Notice } from '../lib/team'

const a = { id: 'a@example.test', name: '阿青', profile: null }
const b = { id: 'b@example.test', name: '阿蓝', profile: null }
const note = (to: string, at: number, text: string): Notice => ({ id: to + text + at, to, at, text, read: false })

test('私信只计一次未读，读完会话不会残留旧版通知红点', () => {
  const sent = doSend(EMPTY_SHARED, a, b.id, '操场见', 100).next!
  assert.equal(sent.messages.length, 1)
  assert.equal(sent.notices.length, 0)
  const legacy = { ...sent, notices: [note(b.id, 100, '阿青 给你发来一条私信')] }
  assert.deepEqual(inboxFor(legacy, b.id).notices, [])
  const read = inboxFor(doRead(legacy, b.id, a.id), b.id)
  assert.ok(read.messages[0].read)
  assert.deepEqual(read.notices, [])
  assert.equal(legacy.notices.length, 1)
  assert.equal(legacy.notices[0].read, false)
})

test('关联请求和同意、拒绝均只走私信；权限与回复状态保持不变', () => {
  for (const accept of [true, false]) {
    const pending = doLinkRequest(EMPTY_SHARED, a, b.id, [], 200).next!
    const id = pending.messages[0].id
    assert.equal(pending.notices.length, 0)
    assert.equal(doLinkAnswer(pending, a, id, accept).result.ok, false)
    const answer = doLinkAnswer(pending, b, id, accept, 201)
    assert.equal(answer.extra, a.id)
    const state = answer.next!
    assert.equal(state.notices.length, 0)
    assert.equal(state.messages[0].status, accept ? 'accepted' : 'declined')
    assert.equal(state.messages[0].read, true)
    assert.equal(state.messages[1].to, a.id)
    assert.equal(state.messages[1].read, false)
    assert.equal(doLinkAnswer(state, b, id, !accept).result.ok, false)
    const request = note(b.id, 200, '阿青 向你发来关联许可，请在私信里处理')
    const yes = note(a.id, 201, '阿蓝 同意了你的关联许可')
    const no = note(a.id, 201, '阿蓝 拒绝了你的关联许可')
    const legacy = { ...state, notices: [request, yes, no] }
    assert.deepEqual(inboxFor(legacy, b.id).notices, [])
    assert.deepEqual(inboxFor(legacy, a.id).notices, [accept ? no : yes])
  }
})

test('保留组队、举报、无对应收件的通知，不跨账号匹配或暴露消息', () => {
  const sent = doSend(EMPTY_SHARED, a, b.id, '你好', 300).next!
  const chat = doSend(sent, b, a.id, '你好', 301).next!
  const keep = [
    note(b.id, 300, '你已加入「自习」，可以私信 阿青 约定细节'),
    note(b.id, 300, '已举报发广告账号'),
    note(b.id, 300, '阿青 向你发来关联许可，请在私信里处理'),
    note(b.id, 301, '阿青 给你发来一条私信'),
  ]
  const state = { ...chat, notices: [...keep, note(a.id, 300, '阿蓝 给你发来一条私信')] }
  assert.deepEqual(inboxFor(state, b.id).notices, keep)
  assert.deepEqual(inboxFor(state, 'other@example.test'), { messages: [], notices: [] })
})
