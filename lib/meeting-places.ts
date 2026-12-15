import { inside, spawnOf, type RoomId } from './hall-zones'
import type { HallPlayer } from './figure'
import type { Category, Invite } from './team'

export type Place = {
  title: string
  aliases: string[]
  intro: string
  zone: Category
  room?: RoomId
  scenes: [number, string][]
}

export const places: Place[] = [
  { title: '图书馆', aliases: ['圖書館', '图书楼', '图书管', '图馆'], intro: '看看靠海的阅读空间，选一处和同学见面、一起自习。', zone: '学习搭子', scenes: [[27335703, '外观'], [27310152, '大门'], [27310174, '室内']] },
  { title: '公共教学楼', aliases: ['教学楼', '公教楼', '公教'], intro: '适合约同课同学复盘笔记、讨论作业或集中备考。', zone: '语言搭子', scenes: [[27335709, '教学楼']] },
  { title: '滨海体育场', aliases: ['体育场', '田径场', '操场'], intro: '到蓝色跑道看看，约夜跑、足球和体能训练搭子。', zone: '运动搭子', scenes: [[27335713, '田径场']] },
  { title: '游泳馆', aliases: ['泳池', '游泳池'], intro: '看看泳池和泳道，找一起练习游泳的同学。', zone: '运动搭子', room: 'pool', scenes: [[27335707, '泳池']] },
  { title: '综合体育中心', aliases: ['体育中心', '体育馆', '综合体育馆'], intro: '适合约羽毛球、篮球等球类活动。', zone: '运动搭子', room: 'gym', scenes: [[27335704, '体育中心']] },
  { title: '中国传媒大学', aliases: ['中传', '传媒大学'], intro: '想拍校园短片、配音或参加文艺活动，可以在这里约搭档。', zone: '娱乐搭子', scenes: [[27335353, '中传']] },
  { title: '北京体育大学', aliases: ['北体', '体育大学'], intro: '约同学一起跑步、力量训练或打卡。', zone: '运动搭子', scenes: [[27335349, '北体']] },
  { title: '一号食堂', aliases: ['1号学生食堂', '一号学生食堂', '1号食堂', '一食堂', '一餐厅', '一食'], intro: '看看食堂周边，约同学拼桌吃饭。', zone: '约饭', scenes: [[27335706, '食堂']] },
  { title: '公共实验楼', aliases: ['实验楼', '实验大楼'], intro: '适合约同学讨论课题、实验和课程项目。', zone: '学习搭子', scenes: [[27335705, '视角一'], [27335708, '视角二']] },
  { title: '中央民族大学', aliases: ['中央民大', '民大'], intro: '约同学练口语，聊聊不同的校园文化。', zone: '语言搭子', scenes: [[27335350, '民大']] },
  { title: '北京邮电大学', aliases: ['北邮'], intro: '约同学聊技术、组电竞小队或一起做游戏。', zone: '娱乐搭子', scenes: [[27335716, '北邮']] },
  { title: '电子科技大学', aliases: ['成电', '电子科大', '电科'], intro: '找伙伴交流科创项目、一起准备比赛。', zone: '其他搭子', scenes: [[27335715, '电科']] },
  { title: '学生会堂', aliases: ['大会堂', '会堂'], intro: '想排练乐队、舞蹈或参加演出，可以在这里约同伴。', zone: '其他搭子', room: 'hall', scenes: [[27335714, '学生会堂']] },
  { title: '学生生活 1 区', aliases: ['学生生活一区', '生活一区', '生活1区', '宿舍一区', '宿舍1区'], intro: '从生活区出发，找顺路拼车的同学。', zone: '拼车', scenes: [[27335351, '生活一区']] },
  { title: '学生生活 2 区', aliases: ['学生生活二区', '生活二区', '生活2区', '宿舍二区', '宿舍2区'], intro: '约室友和同学一起拼单购买日用品。', zone: '拼单', scenes: [[27335352, '生活二区']] },
  { title: '生活区出发站', aliases: ['公交调度站', '生活区车站', '教师公寓'], intro: '约校园周边骑行、散步和周末出游。', zone: '旅行搭子', scenes: [[27335712, '生活区鸟瞰'], [27335711, '教师公寓']] },
]

const normalize = (text: string) => text.normalize('NFKC').replace(/\s+/g, '')

// 优先取最先出现的地点，同位置优先长名称。楼层、门牌等仍原样保存在邀请里。
const names = places.flatMap(place => [place.title, ...place.aliases].map(name => ({ place, name: normalize(name) })))
  .sort((a, b) => b.name.length - a.name.length)

export function meetingPlace(where: string): Place | null {
  const text = normalize(where.split('→', 1)[0])
  let first = Infinity
  let match: Place | null = null
  for (const { place, name } of names) {
    const index = text.indexOf(name)
    if (index !== -1 && index < first) {
      match = place
      first = index
    }
  }
  return match
}

export function atPlace(invite: Invite, place: Place) {
  // 仅展示实际发布的邀请，不混入大厅自带的演示卡片。
  return invite.id.startsWith('m') && !invite.closed && meetingPlace(invite.where) === place
}

// 仅在地点视图投影发起人，不覆盖本人实际位置。一个人可在多个地点发起，每处只展示一次。
export function meetingPlayers(players: HallPlayer[], me: string, place: Place, invites: Invite[]) {
  const hosts = new Set(invites.filter(i => atPlace(i, place)).map(i => i.authorId))
  const start = place.room ? inside(place.room) : spawnOf(place.zone)
  let index = 0
  return players.filter(p => p.id === me || hosts.has(p.id)).map(p => {
    if (p.id === me) return p
    const slot = index++
    // 沿等距镜头的左右方向排布，避免发起人的名牌挡住彼此和访客。
    const lateral = [-2.35, 2.35, 0][slot % 3] + Math.floor(slot / 9) * 0.55
    const depth = 2.4 + (slot % 3 === 2 ? 1.4 : 0) + Math.floor(slot / 3) % 3 * 2.55
    return {
      ...p,
      x: start.x + (lateral - depth) * Math.SQRT1_2,
      z: start.z - (lateral + depth) * Math.SQRT1_2,
      dir: Math.PI / 4 - Math.atan2(lateral, depth),
    }
  })
}
