import {
  IconBook2, IconCar, IconDeviceGamepad2, IconDots, IconLanguage, IconLayoutGrid,
  IconPlane, IconRun, IconSchool, IconShoppingBag, IconToolsKitchen2,
} from '@tabler/icons-react'

import { inviteStatus, type Category, type Invite } from '@/lib/team'

export const CATEGORY_UI = {
  拼车: { label: '拼车', tint: 'blue', icon: IconCar },
  约饭: { label: '约饭', tint: 'apricot', icon: IconToolsKitchen2 },
  学习搭子: { label: '自习', tint: 'mint', icon: IconBook2 },
  运动搭子: { label: '运动', tint: 'olive', icon: IconRun },
  娱乐搭子: { label: '娱乐', tint: 'violet', icon: IconDeviceGamepad2 },
  拼单: { label: '拼单', tint: 'rose', icon: IconShoppingBag },
  语言搭子: { label: '语言', tint: 'blue', icon: IconLanguage },
  考研搭子: { label: '考研', tint: 'mint', icon: IconSchool },
  旅行搭子: { label: '旅行', tint: 'apricot', icon: IconPlane },
  其他搭子: { label: '其他', tint: 'neutral', icon: IconDots },
} satisfies Record<Category, { label: string; tint: string; icon: typeof IconLayoutGrid }>

export const BROWSE_CATEGORIES = Object.keys(CATEGORY_UI) as Category[]

export function CategoryMark({ category }: { category: Category }) {
  const { icon: Icon, tint } = CATEGORY_UI[category] ?? CATEGORY_UI.其他搭子
  return <span className='category-mark' data-tint={tint}><Icon aria-hidden='true' />{category}</span>
}

export function matchesInvite(invite: Invite, terms: string[]) {
  if (!terms.length) return true
  const p = invite.profile
  const text = [
    invite.what, invite.where, invite.when, invite.requirement, invite.category,
    CATEGORY_UI[invite.category]?.label, invite.author, invite.school, inviteStatus(invite),
    p.major, p.grade, p.mbti, p.zodiac, p.nativeLang, ...p.interests, ...p.learningLangs, ...p.games,
  ].join(' ').toLowerCase()
  return terms.every((term) => text.includes(term))
}
