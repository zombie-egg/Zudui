import { PLAY_STYLES, type PlayStyle } from '@/lib/basketball'

export const ROSTER = {
  handle: { number: '11', name: '欧文', role: '控球后卫', skill: '极速换手', detail: '快速换手，连续变向 3 次，正面换手拉杆，侧翼反手拉杆。', color: '#11151f', trim: '#f5f7ff' },
  sniper: { number: '30', name: '库里', role: '远投射手', skill: '超远射程', detail: '快速出手，远投绿区加宽 35%。近筐低手上篮，稍远高抛。', color: '#1249a2', trim: '#ffcd53' },
  power: { number: '23', name: '詹姆斯', role: '强攻前锋', skill: '双手重扣', detail: '突破迎防可隔扣或强起上篮，正面双手重扣，侧翼单手劈扣。', color: '#301925', trim: '#ffcd82' },
  guard: { number: '11', name: '姚明', role: '防守中锋', skill: '禁区封锁', detail: '高点封盖，基础冷却 1.48 秒。贴身可从背后抢断，近筐劈扣或长臂上篮。', color: '#fff6ec', trim: '#b51c2d' },
  kobe: { number: '24', name: '科比', role: '得分后卫', skill: '后仰跳投', detail: '后仰出手快，绿区加宽，每回合变化。近筐正面上篮、侧翼拉杆，背后也能肘击拦截。', color: '#552a98', trim: '#ffdb76' },
  young: { number: '0', name: '尼克杨', role: '得分后卫', skill: '大变向', detail: '大幅横移晃开防守。对位科比时抢断更快更远、连招 3 次，投篮绿区加宽 35%。', color: '#ffca38', trim: '#43227c' },
} as const satisfies Record<PlayStyle, { number: string; name: string; role: string; skill: string; detail: string; color: string; trim: string }>

const key = 'zudui.court.style'
export function savedStyle(): PlayStyle {
  try {
    const value = localStorage.getItem(key)
    return PLAY_STYLES.find(style => style === value) ?? 'handle'
  } catch { return 'handle' }
}

export function rememberStyle(style: PlayStyle) {
  try { localStorage.setItem(key, style) } catch { /* 隐私模式只在本次进场生效。 */ }
}
