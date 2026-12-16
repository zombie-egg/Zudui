import { createHash } from 'node:crypto'

import type { Profile } from '../team'

// 上传的头像是 data URL（每张约 10–20KB）。如果把它放进轮询数据，每个人每次同步都要把所有人的头像重新下载一遍，
// 人一多就把服务器带宽占满。这里换成带版本号的图片地址，浏览器只下载一次，之后走缓存。
export function avatarUrl(email: string, avatar: string | undefined): string | undefined {
  if (!avatar?.startsWith('data:')) return avatar
  const v = createHash('sha256').update(avatar).digest('hex').slice(0, 12)
  return `/api/avatar?u=${encodeURIComponent(email)}&v=${v}`
}

export function withAvatarUrl<T extends Profile>(email: string, p: T): T {
  return p.avatar?.startsWith('data:') ? { ...p, avatar: avatarUrl(email, p.avatar) } : p
}
