import { SEED_INVITES } from './seed'
import type { Profile } from './team'

// 演示账号：密码统一为 123456，邮箱可在登录页直接登录
export const DEMO_PASSWORD = '123456'

const IDS: Record<string, string> = { '小林': 'lin', '阿哲': 'zhe', 'Emma': 'emma', '小周': 'zhou', '阿宁': 'ning', '老K': 'laok' }

export const demoIdOf = (name: string) => (IDS[name] ? `${IDS[name]}@lixian.demo` : undefined)

export const DEMO_ACCOUNTS: { id: string; name: string; profile: Profile }[] = Object.keys(IDS).map((name) => ({
  id: demoIdOf(name) as string,
  name,
  profile: { ...SEED_INVITES.find((i) => i.author === name)!.profile, nickname: name },
}))
