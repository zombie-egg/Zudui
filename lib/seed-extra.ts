import { demoIdOf } from './demo'
import { SEED_INVITES } from './seed'
import type { Category, Invite } from './team'

const DAY = 86400e3
const now = Date.now()
const rnd = (n: number) => ((n * 9301 + 49297) % 233280) / 233280
const NAMES = ['小林', '阿哲', 'Emma', '小周', '阿宁', '老K']
const profileOf = (name: string) => SEED_INVITES.find((i) => i.author === name)!.profile

const T: [Category, string, string, string, string][] = [
  ['语言搭子', '找个练英语口语的搭子', '图书馆2楼', '每晚8点', '希望英语四级以上，互相纠音'],
  ['语言搭子', '找个互相纠音的日语搭子', '线上', '周三晚上', '日语N4以上，每周固定练习'],
  ['语言搭子', '找个每天早起背单词的搭子', '图书馆自习室', '早上7点', '希望每天打卡，互相监督'],
  ['语言搭子', '找个中英互换的语言搭子', '咖啡馆', '周末下午', '母语中文或英语均可'],
  ['考研搭子', '找个一起刷数学真题的考研搭子', '图书馆3楼', '工作日下午', '目标院校相近，每周复盘'],
  ['考研搭子', '找个互相监督打卡的考研搭子', '自习室', '每天早上', '希望是E人，不拖延'],
  ['运动搭子', '找个周末去海边冲浪的搭子', '日月湾', '周六上午', '不用会冲浪，能拍照就行'],
  ['运动搭子', '找个晚上操场跑步的搭子', '田径场', '每晚9点', '配速不限，能坚持就行'],
  ['运动搭子', '找个打羽毛球的搭子', '体育馆', '周五下午', '水平不限，自带球拍'],
  ['娱乐搭子', '找个一起玩剧本杀的搭子', '校外剧本杀店', '周五晚上', '不抢麦就好'],
  ['娱乐搭子', '找个一起打游戏的搭子', '线上', '每晚10点', '心态好，不骂人'],
  ['学习搭子', '找个图书馆自习的搭子', '图书馆4楼', '工作日全天', '安静自习，互不打扰'],
  ['学习搭子', '找个一起准备四六级的搭子', '教学楼自习室', '每天晚自习', '词汇量三千以上'],
  ['旅行搭子', '找个周末去万宁玩的搭子', '万宁', '下周日', '能一起拼车'],
  ['其他搭子', '找个一起拍校园照片的摄影搭子', '校园各处', '周六上午', '有相机或手机都行'],
  ['其他搭子', '找个周末一起做饭的干饭搭子', '公寓厨房', '周日中午', '会做一两道菜就行'],
]

// 演示号在近 90 天里陆续发起的邀请，越近越密集，用来驱动趋势图和数据卡片
const generated: Invite[] = Array.from({ length: 48 }, (_, k) => {
  const [category, what, where, when, requirement] = T[k % T.length]
  const author = NAMES[(k * 5 + 1) % NAMES.length]
  const profile = profileOf(author)
  const limit = [2, 3, 4][k % 3]
  const off = Math.floor(Math.pow(rnd(k + 1), 1.6) * 88) + 1
  return {
    id: `g${k + 13}`,
    author,
    school: profile.school,
    category,
    what,
    where,
    when,
    requirement,
    profile,
    createdAt: now - off * DAY - Math.floor(rnd(k + 9) * 20) * 3600e3,
    joined: Math.min(limit, 1 + Math.floor(rnd(k + 3) * limit)),
    limit,
    closed: off > 40 && k % 4 === 0,
  }
})

export const ALL_SEED: Invite[] = [...SEED_INVITES, ...generated].map((i) => ({ ...i, authorId: demoIdOf(i.author) }))
