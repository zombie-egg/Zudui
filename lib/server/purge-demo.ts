import path from 'node:path'
import type { DatabaseSync } from 'node:sqlite'

import { EMPTY_SHARED, type Shared } from '../team'

// 一次性迁移：删除早期的 6 个演示账号、它们的种子邀请（s1–s12、g13–g60）以及相关的加入记录、私信和通知。
// 执行前先把整个库备份到同目录的 zudui.pre-purge-<时间>.db，执行后写入 kv 标记，不会重复跑。
const FLAG = 'purged-demo:v1'
const DEMO_SUFFIX = '@lixian.demo'
const DEMO_NAMES = ['小林', '阿哲', 'Emma', '小周', '阿宁', '老K']
const SEED_ID = /^[sg]\d+$/
const SEED_TITLES = [
  '找个练英语口语的搭子', '找个每天早起背单词的搭子', '找个中英互换的语言搭子', '找个周末去三亚冲浪的搭子',
  '找个一起玩剧本杀的搭子', '找个一起刷政治真题的考研搭子', '找个晚上操场跑步的搭子', '找个图书馆自习的搭子',
  '找个一起去万宁冲浪的搭子', '找个练日语会话的搭子', '找个一起准备四六级的搭子', '找个周六下午打羽毛球的搭子',
  '找个互相纠音的日语搭子', '找个一起刷数学真题的考研搭子', '找个互相监督打卡的考研搭子', '找个周末去海边冲浪的搭子',
  '找个打羽毛球的搭子', '找个一起打游戏的搭子', '找个周末去万宁玩的搭子', '找个一起拍校园照片的摄影搭子',
  '找个周末一起做饭的干饭搭子',
]

export function purgeDemo(d: DatabaseSync, dir: string) {
  if (d.prepare('SELECT 1 FROM kv WHERE key = ?').get(FLAG)) return

  const backup = path.join(dir, `zudui.pre-purge-${Date.now()}.db`)
  d.prepare('VACUUM INTO ?').run(backup)

  const isDemo = (id?: string) => !!id && id.endsWith(DEMO_SUFFIX)
  d.exec('BEGIN IMMEDIATE')
  try {
    const like = `%${DEMO_SUFFIX}`
    for (const t of ['users', 'profiles', 'sessions', 'codes']) d.prepare(`DELETE FROM ${t} WHERE email LIKE ?`).run(like)
    d.prepare('DELETE FROM links WHERE a LIKE ? OR b LIKE ?').run(like, like)
    for (const t of ['figures', 'presence']) {
      if (d.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t)) {
        d.prepare(`DELETE FROM ${t} WHERE email LIKE ?`).run(like)
      }
    }
    d.prepare("DELETE FROM kv WHERE key LIKE 'owner-linked:%'").run()

    const row = d.prepare("SELECT value FROM kv WHERE key = 'shared'").get() as { value: string } | undefined
    if (row) {
      const s: Shared = { ...EMPTY_SHARED, ...JSON.parse(row.value) }
      const realNames = new Set((d.prepare('SELECT name FROM users').all() as { name: string }[]).map((r) => r.name))
      // 真实用户没在用的演示昵称，出现在通知里就说明是演示号相关的
      const names = DEMO_NAMES.filter((n) => !realNames.has(n))
      const mine = s.mine.filter((i) => !isDemo(i.authorId))
      const realTitles = new Set(mine.map((i) => i.what))
      const titles = SEED_TITLES.filter((t) => !realTitles.has(t)).map((t) => `「${t}」`)
      const next: Shared = {
        mine,
        banned: s.banned.filter((id) => !isDemo(id)),
        closed: s.closed.filter((id) => !SEED_ID.test(id)),
        joinLog: s.joinLog.filter((e) => !isDemo(e.userId) && !SEED_ID.test(e.inviteId)),
        messages: s.messages.filter((m) => !isDemo(m.from) && !isDemo(m.to)),
        notices: s.notices.filter(
          (n) => !isDemo(n.to) && !names.some((x) => n.text.includes(x)) && !titles.some((x) => n.text.includes(x)),
        ),
      }
      d.prepare("UPDATE kv SET value = ? WHERE key = 'shared'").run(JSON.stringify(next))
    }
    d.prepare("UPDATE kv SET value = CAST(value AS INTEGER) + 1 WHERE key = 'version'").run()
    d.prepare('INSERT INTO kv (key, value) VALUES (?, ?)').run(FLAG, backup)
    d.exec('COMMIT')
  } catch (e) {
    d.exec('ROLLBACK')
    throw e
  }
}
