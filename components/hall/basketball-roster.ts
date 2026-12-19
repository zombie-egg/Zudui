import { PLAY_STYLES, type PlayStyle } from '@/lib/basketball'

export const ROSTER = {
  handle: { number: '07', name: '欧文', role: '控球后卫', skill: '极速换手', detail: '可连做 3 次变向。正面换手拉杆，侧翼反手拉杆。', color: '#6effd1' },
  power: { number: '32', name: '詹姆斯', role: '强攻前锋', skill: '双手重扣', detail: '2.65 米内起跳，正面双手重扣，侧翼单手劈扣。', color: '#ffb572' },
  sniper: { number: '11', name: '库里', role: '远投射手', skill: '超远射程', detail: '远投绿区加宽 35%。近筐低手上篮，稍远高抛。', color: '#86ceff' },
  guard: { number: '05', name: '文班亚马', role: '防守中锋', skill: '禁区封锁', detail: '扩大封盖范围，冷却 1.8 秒。近筐正面扣篮，其余长臂上篮。', color: '#dac0ff' },
} as const satisfies Record<PlayStyle, { number: string; name: string; role: string; skill: string; detail: string; color: string }>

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
