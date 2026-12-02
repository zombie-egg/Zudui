import type { Invite } from './team'

const now = Date.now()

export const SEED_INVITES: Invite[] = [
  {
    id: 's1', author: '小林', school: '海南大学', category: '语言搭子',
    what: '找个练英语口语的搭子', where: '图书馆2楼', when: '每晚8点',
    requirement: '希望英语四级以上，愿意互相纠音', createdAt: now - 3600e3,
    profile: { school: '海南大学', grade: '大二', major: '英语', gender: '女', mbti: 'E人', zodiac: '天秤座', interests: ['英语口语', '吉他', '羽毛球'], nativeLang: '中文', learningLangs: ['英语', '日语'], langLevel: '英语 CET-6', games: ['原神'] },
  },
  {
    id: 's2', author: '阿哲', school: '海南大学', category: '考研搭子',
    what: '找个每天早起背单词的搭子', where: '图书馆自习室', when: '早上6:30',
    requirement: '希望是E人，互相监督打卡', createdAt: now - 7200e3,
    profile: { school: '海南大学', grade: '大三', major: '计算机', gender: '男', mbti: 'E人', zodiac: '双子座', interests: ['考研', '羽毛球', '跑步'], nativeLang: '中文', learningLangs: ['英语'], langLevel: '英语 CET-4', games: ['王者荣耀'] },
  },
  {
    id: 's3', author: 'Emma', school: '三亚学院', category: '语言搭子',
    what: '找个中英互换的语言搭子', where: '线上或咖啡馆', when: '周末下午',
    requirement: '母语中文，想学中文的我可以教英语', createdAt: now - 10800e3,
    profile: { school: '三亚学院', grade: '大一', major: '国际贸易', gender: '女', mbti: 'E人', zodiac: '狮子座', interests: ['英语口语', '剧本杀', '旅行'], nativeLang: '英语', learningLangs: ['中文'], langLevel: '中文 HSK3', games: ['Switch', '原神'] },
  },
  {
    id: 's4', author: '小周', school: '海南师范大学', category: '运动搭子',
    what: '找个周末去三亚冲浪的搭子', where: '海边', when: '周六傍晚',
    requirement: '不用会冲浪，能一起拍照就行', createdAt: now - 18000e3,
    profile: { school: '海南师范大学', grade: '大二', major: '体育教育', gender: '男', mbti: 'E人', zodiac: '射手座', interests: ['冲浪', '羽毛球', '吉他'], nativeLang: '中文', learningLangs: [], games: ['王者荣耀'] },
  },
  {
    id: 's5', author: '阿宁', school: '海南大学', category: '娱乐搭子',
    what: '找个一起玩剧本杀的搭子', where: '校外剧本杀店', when: '周五晚上',
    requirement: '希望是I人也没关系，不抢麦就好', createdAt: now - 30000e3,
    profile: { school: '海南大学', grade: '大四', major: '汉语言文学', gender: '女', mbti: 'I人', zodiac: '双鱼座', interests: ['剧本杀', '吉他', '读书'], nativeLang: '中文', learningLangs: ['日语'], langLevel: '日语 N3', games: ['光遇', '原神'] },
  },
  {
    id: 's6', author: '老K', school: '海南大学', category: '考研搭子',
    what: '找个一起刷政治真题的考研搭子', where: '图书馆3楼', when: '工作日下午',
    requirement: '希望目标院校相近，每周复盘一次', createdAt: now - 50000e3,
    profile: { school: '海南大学', grade: '大四', major: '法学', gender: '男', mbti: 'I人', zodiac: '摩羯座', interests: ['考研', '读书', '跑步'], nativeLang: '中文', learningLangs: ['英语'], langLevel: '英语 CET-6', games: [] },
  },
]
