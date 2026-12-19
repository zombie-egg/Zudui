import { PLAY_STYLES, type PlayStyle } from '@/lib/basketball'

export const ROSTER = {
  handle: { number: '07', name: '欧文', role: '控球后卫', skill: '极速换手', detail: '连续衔接 3 次变向，换手后更快启动。', color: '#6effd1' },
  power: { number: '32', name: '詹姆斯', role: '强攻前锋', skill: '双手重扣', detail: '距篮筐 2.65 米就能起跳，更难被封盖。', color: '#ffb572' },
  sniper: { number: '11', name: '库里', role: '远投射手', skill: '超远射程', detail: '三分线外的投篮绿区加宽 35%。', color: '#86ceff' },
  guard: { number: '05', name: '文班亚马', role: '防守中锋', skill: '禁区封锁', detail: '封盖更高、更远，起跳冷却缩短至 1.8 秒。', color: '#dac0ff' },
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
