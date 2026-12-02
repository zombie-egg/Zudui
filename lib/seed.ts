import type { Invite, Profile } from './team'

const now = Date.now()
const h = (n: number) => now - n * 3600e3

const P = (o: Partial<Profile> & { school: string }): Profile => ({
  interests: [],
  learningLangs: [],
  games: [],
  ...o,
})

const LIN = P({ school: '海南大学', grade: '大二', major: '英语', gender: '女', mbti: 'E人', zodiac: '天秤座', interests: ['英语口语', '吉他', '羽毛球'], nativeLang: '中文', learningLangs: ['英语', '日语'], langLevel: '英语 CET-6', games: ['原神'] })
const ZHE = P({ school: '海南大学', grade: '大三', major: '计算机', gender: '男', mbti: 'E人', zodiac: '双子座', interests: ['考研', '羽毛球', '跑步'], nativeLang: '中文', learningLangs: ['英语'], langLevel: '英语 CET-4', games: ['王者荣耀'] })
const EMMA = P({ school: '三亚学院', grade: '大一', major: '国际贸易', gender: '女', mbti: 'E人', zodiac: '狮子座', interests: ['英语口语', '剧本杀', '旅行'], nativeLang: '英语', learningLangs: ['中文'], langLevel: '中文 HSK3', games: ['Switch', '原神'] })
const ZHOU = P({ school: '海南师范大学', grade: '大二', major: '体育教育', gender: '男', mbti: 'E人', zodiac: '射手座', interests: ['冲浪', '羽毛球', '吉他'], nativeLang: '中文', games: ['王者荣耀'] })
const NING = P({ school: '海南大学', grade: '大四', major: '汉语言文学', gender: '女', mbti: 'I人', zodiac: '双鱼座', interests: ['剧本杀', '吉他', '读书'], nativeLang: '中文', learningLangs: ['日语'], langLevel: '日语 N3', games: ['光遇', '原神'] })
const K = P({ school: '海南大学', grade: '大四', major: '法学', gender: '男', mbti: 'I人', zodiac: '摩羯座', interests: ['考研', '读书', '跑步'], nativeLang: '中文', learningLangs: ['英语'], langLevel: '英语 CET-6' })

// 业务模拟数据：大厅卡片、数据表、搜索共用这一份，joined 为已加入人数，limit 为人数上限
export const SEED_INVITES: Invite[] = [
  { id: 's1', author: '小林', school: '海南大学', category: '语言搭子', what: '找个练英语口语的搭子', where: '图书馆2楼', when: '每晚8点', requirement: '希望英语四级以上，愿意互相纠音', createdAt: h(1), joined: 2, limit: 2, profile: LIN },
  { id: 's2', author: '阿哲', school: '海南大学', category: '考研搭子', what: '找个每天早起背单词的搭子', where: '图书馆自习室', when: '早上6:30', requirement: '希望是E人，互相监督打卡', createdAt: h(2), joined: 1, limit: 2, profile: ZHE },
  { id: 's3', author: 'Emma', school: '三亚学院', category: '语言搭子', what: '找个中英互换的语言搭子', where: '线上或咖啡馆', when: '周末下午', requirement: '母语中文，想学中文的我可以教英语', createdAt: h(3), joined: 1, limit: 2, profile: EMMA },
  { id: 's4', author: '小周', school: '海南师范大学', category: '运动搭子', what: '找个周末去三亚冲浪的搭子', where: '海边', when: '周六傍晚', requirement: '不用会冲浪，能一起拍照就行', createdAt: h(5), joined: 1, limit: 3, profile: ZHOU },
  { id: 's5', author: '阿宁', school: '海南大学', category: '娱乐搭子', what: '找个一起玩剧本杀的搭子', where: '校外剧本杀店', when: '周五晚上', requirement: '希望是I人也没关系，不抢麦就好', createdAt: h(8), joined: 4, limit: 4, profile: NING },
  { id: 's6', author: '老K', school: '海南大学', category: '考研搭子', what: '找个一起刷政治真题的考研搭子', where: '图书馆3楼', when: '工作日下午', requirement: '希望目标院校相近，每周复盘一次', createdAt: h(14), joined: 1, limit: 3, profile: K },
  { id: 's7', author: '小林', school: '海南大学', category: '运动搭子', what: '找个晚上操场跑步的搭子', where: '田径场', when: '每晚9点', requirement: '配速不限，能坚持就行', createdAt: h(20), joined: 2, limit: 3, profile: LIN },
  { id: 's8', author: '阿哲', school: '海南大学', category: '学习搭子', what: '找个图书馆自习的搭子', where: '图书馆4楼', when: '工作日全天', requirement: '安静自习，互不打扰', createdAt: h(30), joined: 2, limit: 2, closed: true, profile: ZHE },
  { id: 's9', author: '小周', school: '海南师范大学', category: '旅行搭子', what: '找个一起去万宁冲浪的搭子', where: '万宁日月湾', when: '下周日', requirement: '希望是E人，能一起拼车', createdAt: h(36), joined: 1, limit: 3, profile: ZHOU },
  { id: 's10', author: '阿宁', school: '海南大学', category: '语言搭子', what: '找个练日语会话的搭子', where: '线上', when: '周三晚上', requirement: '日语N4以上，愿意每周固定练习', createdAt: h(48), joined: 1, limit: 2, profile: NING },
  { id: 's11', author: 'Emma', school: '三亚学院', category: '学习搭子', what: '找个一起准备四六级的搭子', where: '三亚学院图书馆', when: '每天晚自习', requirement: '希望词汇量在三千以上', createdAt: h(60), joined: 2, limit: 4, profile: EMMA },
  { id: 's12', author: '老K', school: '海南大学', category: '运动搭子', what: '找个周六下午打羽毛球的搭子', where: '体育馆', when: '周六下午', requirement: '水平不限，自带球拍', createdAt: h(72), joined: 4, limit: 4, profile: K },
]
