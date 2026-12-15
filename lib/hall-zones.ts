import type { Category, Invite } from './team'

export const WORLD = { width: 120, depth: 60 } as const
export const ZONE_HALF = 8
export const GROUPS = ['全部', '学习', '运动', '文艺', '科技', '生活'] as const
export type CampusGroup = (typeof GROUPS)[number]

// px/py 是导览插画中的百分比，x/z 是可步行的游戏坐标。全景编号沿用 public/campus.html。
// 导览有六个锚点，其余为示意位置，不能用于步行导航。
function site<const T extends string>(
  id: T, place: string, short: string, emoji: string, group: CampusGroup, category: Category,
  px: number, py: number, x: number, z: number, intro: string, scenes: [number, string][], aliases: string[] = [],
) {
  return { id, place, short, emoji, group, category, px, py, x, z, intro, scenes, aliases }
}

export const PLAZA = site('plaza', '黎安广场', '广场', '⛲', '全部', '其他搭子', 43, 79, 0, 0,
  '从海湾上空看校园，或到喷泉边和同学碰面。', [[27335710, '园区鸟瞰'], [27335717, '教学区鸟瞰']])

export const ZONES = [
  site('library', '图书馆', '自习', '📚', '学习', '考研搭子', 36.1, 36.9, -30, -20,
    '在海边的书塔找个靠窗座位，一起读书、备考。', [[27310174, '室内'], [27310152, '大门'], [27335703, '外观']]),
  site('track', '滨海体育场', '夜跑', '👟', '运动', '运动搭子', 16.3, 64.6, -50, 0,
    '沿着蓝色跑道迎风慢跑，约一场落日足球赛。', [[27335713, '田径场']], ['操场', '田径场', '跑道']),
  site('media', '中国传媒大学', '影像', '🎬', '文艺', '娱乐搭子', 53, 39, -10, -20,
    '从摄影到配音，来光影棚组个校园短片剧组。', [[27335353, '中传']], ['中传']),
  site('bsu', '北京体育大学', '体能', '🏋️', '运动', '运动搭子', 68.4, 47.2, 10, -20,
    '到体能训练区找互相计时、一起打卡的训练伙伴。', [[27335349, '北体']], ['北体']),
  site('lab', '公共实验楼', '实验', '🔬', '科技', '学习搭子', 55.85, 63.4, 10, 20,
    '在全息实验台旁交流课题，一起做实验、跑数据。', [[27335705, '视角一'], [27335708, '视角二']], ['实验楼']),
  site('pool', '游泳馆', '游泳', '🏊', '运动', '运动搭子', 86, 69, 50, 0,
    '在蓝色泳道边集合，找同频的游泳和练习搭子。', [[27335707, '泳池']], ['泳池']),
  site('class', '公共教学楼', '学习', '📝', '学习', '学习搭子', 26.7, 82.2, -30, 20,
    '找同课同学复盘笔记，或约一间空教室刷题。', [[27335709, '教学楼']], ['教学楼']),
  site('gym', '综合体育中心', '球类', '🏀', '运动', '运动搭子', 87.8, 53, 50, -20,
    '羽毛球双打还差一位？来球场找人补位。', [[27335704, '体育中心']], ['体育馆', '体育中心']),
  site('food', '一号食堂', '约饭', '🍜', '生活', '约饭', 73, 65, 30, 0,
    '在一食堂门口集合，一起探店、拼桌尝新。', [[27335706, '一号食堂']], ['一食堂', '第一食堂']),
  site('muc', '中央民族大学', '语言', '🌏', '文艺', '语言搭子', 60.5, 53, -30, 0,
    '围坐在交流圆桌旁，练口语、交换不同的文化故事。', [[27335350, '民大']], ['民大', '央民']),
  site('bupt', '北京邮电大学', '电竞', '🎮', '科技', '娱乐搭子', 80, 29, 30, -20,
    '在霓虹机房组一支电竞小队，开黑或做游戏。', [[27335716, '北邮']], ['北邮']),
  site('uestc', '电子科技大学', '科创', '🛰️', '科技', '其他搭子', 66, 31, 30, 20,
    '来卫星工坊给机器人调参，组队参加科创比赛。', [[27335715, '电科']], ['成电', '电科']),
  site('stage', '学生会堂', '舞台', '🎤', '文艺', '娱乐搭子', 42.2, 57.4, -10, 20,
    '来星光舞台排练乐队、舞蹈，找校园演出搭档。', [[27335714, '学生会堂']], ['礼堂']),
  site('ride', '学生生活 1 区', '拼车', '🚕', '生活', '拼车', 61, 82, -50, 20,
    '在一区公共集合点等车，找顺路去车站的同学。', [[27335351, '生活一区']], ['生活一区', '宿舍一区']),
  site('shop', '学生生活 2 区', '拼单', '🛍️', '生活', '拼单', 77, 84, 50, 20,
    '在二区小集市拼水果、奶茶和日用品。', [[27335352, '生活二区']], ['生活二区', '宿舍二区']),
  site('bay', '生活区出发站', '旅行', '⛵', '生活', '旅行搭子', 27.6, 48.2, -50, -20,
    '从生活区出发，找人一起沿海骑行、周末短途旅行。', [[27335712, '生活区鸟瞰'], [27335711, '教师公寓']]),
]

export const ALL_PLACES = [PLAZA, ...ZONES]
export type Zone = (typeof ALL_PLACES)[number]
export type ZoneId = Zone['id']

export function spawnOf(id: ZoneId) {
  if (id === 'plaza') return { x: 0, z: 2.5 }
  const z = ZONES.find((x) => x.id === id)!
  return { x: z.x + 0.5, z: z.z + (id === 'pool' ? 5.8 : 3.6) }
}

export function zoneAt(x: number, z: number): Zone | null {
  for (const zone of ZONES) if (Math.abs(x - zone.x) <= ZONE_HALF && Math.abs(z - zone.z) <= ZONE_HALF) return zone
  if (Math.abs(x) < 18 && Math.abs(z) < 8) return PLAZA
  return null
}

// 明确的集合地点优先。未注明地点的老邀请按主题推荐，不能误报为在此集合。
export function meetingPoint(invite: Invite) {
  const start = invite.where.split('→')[0].replace(/\s/g, '')
  if (/校外|三亚学院|海南大学/.test(start)) return
  // 先找标准名，再考虑简称。比如“北京体育大学游泳馆”应归入泳馆。
  if (/游泳馆|泳池/.test(start)) return ZONES.find(z => z.id === 'pool')
  return ALL_PLACES.find(z => start.includes(z.place.replace(/\s/g, '')))
    ?? ALL_PLACES.find(z => z.aliases.some(n => start.includes(n)))
}

export function atSite(invite: Invite, zone: Zone) {
  return meetingPoint(invite)?.id === zone.id
}
