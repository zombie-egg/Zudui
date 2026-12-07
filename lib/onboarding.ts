import type { Profile } from './team'

export const MBTI_TYPES = ['ISTJ', 'ISFJ', 'INFJ', 'INTJ', 'ISTP', 'ISFP', 'INFP', 'INTP', 'ESTP', 'ESFP', 'ENFP', 'ENTP', 'ESTJ', 'ESFJ', 'ENFJ', 'ENTJ'] as const
export type Mbti = (typeof MBTI_TYPES)[number]
export const ZODIACS = ['白羊座', '金牛座', '双子座', '巨蟹座', '狮子座', '处女座', '天秤座', '天蝎座', '射手座', '摩羯座', '水瓶座', '双鱼座'] as const

export const PROFILE_REQUIREMENTS = {
  basic: { path: '/onboarding/basic', message: '请先完善昵称、学校、班级和年级。' },
  tags: { path: '/onboarding/tags', message: '完善个人标签后即可发布或发起邀请。' },
} as const
export type ProfileStep = keyof typeof PROFILE_REQUIREMENTS

export function hasBasicProfile(profile: Profile | null | undefined): profile is Profile {
  return !!(profile?.nickname?.trim() && profile.school.trim() && profile.className?.trim() && profile.grade?.trim())
}

function hasTag(values: string[] | undefined) {
  return !!values?.some((value) => value.trim())
}

export const PROFILE_TAG_FIELDS = [
  { key: 'mbti', label: 'MBTI', hint: '请选择一种 MBTI 类型。', filled: (p) => MBTI_TYPES.some((type) => type === p.mbti) },
  { key: 'zodiac', label: '星座', hint: '请选择你的星座。', filled: (p) => ZODIACS.some((sign) => sign === p.zodiac) },
  { key: 'singers', label: '喜欢的歌手', hint: '请填写至少一位歌手。', filled: (p) => hasTag(p.singers) },
  { key: 'sports', label: '喜欢的运动', hint: '请选择或填写至少一项运动。', filled: (p) => hasTag(p.sports) },
  { key: 'games', label: '喜欢的游戏', hint: '请选择或填写至少一个游戏。', filled: (p) => hasTag(p.games) },
  { key: 'activities', label: '喜欢做的事', hint: '请填写至少一件你喜欢做的事。', filled: (p) => Boolean(p.activities?.trim()) },
  { key: 'nativeLang', label: '母语', hint: '请选择或填写你的母语。', filled: (p) => Boolean(p.nativeLang?.trim()) },
  { key: 'learningLangs', label: '正在学习的语言', hint: '请选择或填写至少一种正在学习的语言。', filled: (p) => hasTag(p.learningLangs) },
] as const satisfies readonly { key: keyof Profile; label: string; hint: string; filled: (profile: Profile) => boolean }[]

export function missingProfileTags(profile: Profile | null | undefined) {
  return PROFILE_TAG_FIELDS.filter((field) => !profile || !field.filled(profile))
}

export function hasCompleteTags(profile: Profile | null | undefined) {
  return missingProfileTags(profile).length === 0
}

export function publishingRequirement(profile: Profile | null | undefined): ProfileStep | undefined {
  if (!hasBasicProfile(profile)) return 'basic'
  if (!hasCompleteTags(profile)) return 'tags'
}

export function mbtiGroup(value: Profile['mbti']) {
  return value?.startsWith('E') ? 'E人' : value?.startsWith('I') ? 'I人' : undefined
}
