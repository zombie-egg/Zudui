import { z } from 'zod'

// 自定义形象：全部是预制部件，玩家只挑选搭配，不上传图片
// 旧版本里出现过的 id 全部保留，已保存的形象不会失效
export const GENDERS = ['男', '女'] as const

export const SKINS = [
  { id: 'porcelain', label: '白皙', color: '#fde8da' },
  { id: 'light', label: '自然', color: '#f8d7bf' },
  { id: 'rosy', label: '粉润', color: '#f6cbb8' },
  { id: 'warm', label: '暖黄', color: '#ebbd96' },
  { id: 'tan', label: '小麦', color: '#cf9a72' },
  { id: 'deep', label: '深棕', color: '#97644a' },
] as const

export const EYES = [
  { id: 'round', label: '圆圆眼' },
  { id: 'smile', label: '眯眯笑' },
  { id: 'sparkle', label: '星星眼' },
  { id: 'cool', label: '酷酷眼' },
  { id: 'sleepy', label: '慵懒眼' },
] as const

export const HAIRS = [
  { id: 'buzz', label: '寸头' },
  { id: 'short', label: '清爽短发' },
  { id: 'side', label: '侧分' },
  { id: 'fringe', label: '齐刘海' },
  { id: 'curly', label: '羊毛卷' },
  { id: 'wolf', label: '狼尾' },
  { id: 'bob', label: '波波头' },
  { id: 'hime', label: '公主切' },
  { id: 'ponytail', label: '马尾' },
  { id: 'twintail', label: '双马尾' },
  { id: 'bun', label: '丸子头' },
  { id: 'braid', label: '侧编发' },
  { id: 'long', label: '长直发' },
  { id: 'wavy', label: '大波浪' },
] as const

export const HAIR_COLORS = [
  { id: 'black', label: '乌黑', color: '#2e2626' },
  { id: 'brown', label: '栗棕', color: '#6e4128' },
  { id: 'honey', label: '蜂蜜', color: '#c98c42' },
  { id: 'blond', label: '奶金', color: '#ecd193' },
  { id: 'red', label: '酒红', color: '#9c3a3f' },
  { id: 'ash', label: '雾灰', color: '#8f929b' },
  { id: 'pink', label: '樱粉', color: '#eea3b8' },
  { id: 'blue', label: '海蓝', color: '#5179bd' },
] as const

export const TOPS = [
  { id: 'tee', label: 'T 恤' },
  { id: 'hoodie', label: '连帽卫衣' },
  { id: 'shirt', label: '衬衫' },
  { id: 'sweater', label: '毛衣' },
  { id: 'cardigan', label: '针织开衫' },
  { id: 'sailor', label: '水手服' },
  { id: 'blazer', label: '学院西装' },
  { id: 'jersey', label: '球衣' },
  { id: 'jacket', label: '夹克' },
  { id: 'trench', label: '风衣' },
] as const

export const PANTS = [
  { id: 'jeans', label: '牛仔裤' },
  { id: 'slacks', label: '西裤' },
  { id: 'cargo', label: '工装裤' },
  { id: 'joggers', label: '运动裤' },
  { id: 'shorts', label: '短裤' },
] as const

export const SKIRTS = [
  { id: 'pleated', label: '百褶裙' },
  { id: 'aline', label: 'A 字裙' },
  { id: 'pinafore', label: '背带裙' },
  { id: 'long-skirt', label: '长裙' },
] as const

export const SHOES = [
  { id: 'sneakers', label: '帆布鞋' },
  { id: 'runners', label: '跑鞋' },
  { id: 'loafers', label: '乐福鞋' },
  { id: 'maryjane', label: '玛丽珍' },
  { id: 'boots', label: '短靴' },
  { id: 'sandals', label: '凉鞋' },
] as const

export const ACCESSORIES = [
  { id: 'none', label: '不戴' },
  { id: 'glasses', label: '圆框眼镜' },
  { id: 'cap', label: '棒球帽' },
  { id: 'beret', label: '贝雷帽' },
  { id: 'beanie', label: '毛线帽' },
  { id: 'headphones', label: '头戴耳机' },
  { id: 'bow', label: '蝴蝶结' },
  { id: 'flower', label: '小花发卡' },
] as const

export const BAGS = [
  { id: 'none', label: '不背' },
  { id: 'backpack', label: '双肩包' },
  { id: 'tote', label: '帆布包' },
  { id: 'satchel', label: '斜挎包' },
] as const

// 服装通用配色
export const CLOTH_COLORS = [
  { id: 'white', label: '纯白', color: '#fbfaf6' },
  { id: 'cream', label: '奶白', color: '#f4ecdc' },
  { id: 'sand', label: '卡其', color: '#d9bf92' },
  { id: 'lemon', label: '柠黄', color: '#f5d66c' },
  { id: 'apricot', label: '杏橘', color: '#f4a56b' },
  { id: 'cherry', label: '樱桃红', color: '#dc5a64' },
  { id: 'rose', label: '玫粉', color: '#ee93ab' },
  { id: 'lilac', label: '丁香', color: '#b9a4e3' },
  { id: 'sky', label: '天蓝', color: '#8cbce8' },
  { id: 'teal', label: '青绿', color: '#4ba9a2' },
  { id: 'mint', label: '薄荷', color: '#97d1ad' },
  { id: 'forest', label: '墨绿', color: '#33634e' },
  { id: 'navy', label: '藏青', color: '#314370' },
  { id: 'charcoal', label: '炭灰', color: '#4c4f58' },
  { id: 'black', label: '黑色', color: '#2c2b31' },
] as const

type Ids<T extends readonly { id: string }[]> = T[number]['id']
const ids = <T extends readonly { id: string }[]>(list: T) => list.map((x) => x.id) as [Ids<T>, ...Ids<T>[]]
const BOTTOM_IDS = [...ids(PANTS), ...ids(SKIRTS)] as [string, ...string[]]
const cloth = z.enum(ids(CLOTH_COLORS))

// 新增的部位都有默认值，旧版本保存的形象依然能读出来
export const FigureSchema = z.object({
  gender: z.enum(GENDERS),
  skin: z.enum(ids(SKINS)),
  eyes: z.enum(ids(EYES)).default('round'),
  hair: z.enum(ids(HAIRS)),
  hairColor: z.enum(ids(HAIR_COLORS)),
  top: z.enum(ids(TOPS)),
  topColor: cloth,
  bottom: z.enum(BOTTOM_IDS),
  bottomColor: cloth,
  shoes: z.enum(ids(SHOES)),
  shoesColor: cloth,
  accessory: z.enum(ids(ACCESSORIES)).default('none'),
  bag: z.enum(ids(BAGS)).default('none'),
  accColor: cloth.default('apricot'),
}).refine((f) => f.gender === '女' || !isSkirt(f.bottom), { message: '裙子只对女生开放' })

export type Figure = z.output<typeof FigureSchema>

export function isSkirt(bottom: string) {
  return SKIRTS.some((s) => s.id === bottom)
}

export function defaultFigure(gender: string | undefined): Figure {
  return gender === '女'
    ? { gender: '女', skin: 'light', eyes: 'sparkle', hair: 'ponytail', hairColor: 'brown', top: 'sailor', topColor: 'white', bottom: 'pleated', bottomColor: 'navy', shoes: 'loafers', shoesColor: 'black', accessory: 'bow', bag: 'none', accColor: 'cherry' }
    : { gender: '男', skin: 'light', eyes: 'round', hair: 'short', hairColor: 'black', top: 'hoodie', topColor: 'sky', bottom: 'jeans', bottomColor: 'navy', shoes: 'sneakers', shoesColor: 'white', accessory: 'none', bag: 'backpack', accColor: 'apricot' }
}

export const colorOf = (list: readonly { id: string; color: string }[], id: string) => list.find((x) => x.id === id)?.color ?? '#999'

// 大厅里每个人的公开信息：未设置形象的人 figure 为 null，用小灰人代替
export type HallPlayer = {
  id: string
  name: string
  school: string
  grade?: string
  major?: string
  gender?: string
  mbti?: string
  zodiac?: string
  tags: string[]
  avatar?: string
  figure: Figure | null
  online: boolean
  x: number
  z: number
  dir: number
}
