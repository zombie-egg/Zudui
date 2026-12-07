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

export function hasCompleteTags(profile: Profile | null | undefined) {
  return !!(
    profile &&
    MBTI_TYPES.some((type) => type === profile.mbti) &&
    ZODIACS.some((sign) => sign === profile.zodiac) &&
    hasTag(profile.singers) &&
    hasTag(profile.sports) &&
    hasTag(profile.games) &&
    profile.activities?.trim() &&
    profile.nativeLang?.trim() &&
    hasTag(profile.learningLangs)
  )
}

export function publishingRequirement(profile: Profile | null | undefined): ProfileStep | undefined {
  if (!hasBasicProfile(profile)) return 'basic'
  if (!hasCompleteTags(profile)) return 'tags'
}

export function mbtiGroup(value: Profile['mbti']) {
  return value?.startsWith('E') ? 'E人' : value?.startsWith('I') ? 'I人' : undefined
}
