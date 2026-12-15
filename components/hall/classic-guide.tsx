'use client'

import { useEffect, useRef, useState } from 'react'
import { IconChevronLeft, IconChevronRight, IconExternalLink, IconMapPin, IconUsers } from '@tabler/icons-react'
import { ALL_PLACES, type ZoneId } from '@/lib/hall-zones'
import './classic-guide.css'

type Place = {
  title: string
  intro: string
  zone: ZoneId
  scenes: [number, string][]
}

const aerial = { title: '黎安园区航拍', scenes: [[27335710, '园区鸟瞰'], [27335717, '教学区鸟瞰'], [27335712, '生活区鸟瞰']] as [number, string][] }
const places: Place[] = [
  { title: '图书馆', intro: '看看靠海的阅读空间，选一处和同学见面、一起自习。', zone: '学习搭子', scenes: [[27335703, '外观'], [27310152, '大门'], [27310174, '室内']] },
  { title: '公共教学楼', intro: '适合约同课同学复盘笔记、讨论作业或集中备考。', zone: '考研搭子', scenes: [[27335709, '教学楼']] },
  { title: '滨海体育场', intro: '到蓝色跑道看看，约夜跑、足球和体能训练搭子。', zone: '运动搭子', scenes: [[27335713, '田径场']] },
  { title: '游泳馆', intro: '看看泳池和泳道，找一起练习游泳的同学。', zone: '运动搭子', scenes: [[27335707, '泳池']] },
  { title: '综合体育中心', intro: '适合约羽毛球、篮球等球类活动。', zone: '运动搭子', scenes: [[27335704, '体育中心']] },
  { title: '中国传媒大学', intro: '想拍校园短片、配音或参加文艺活动，可以在这里约搭档。', zone: '娱乐搭子', scenes: [[27335353, '中传']] },
  { title: '北京体育大学', intro: '约同学一起跑步、力量训练或打卡。', zone: '运动搭子', scenes: [[27335349, '北体']] },
  { title: '一号食堂', intro: '看看食堂周边，约同学拼桌吃饭。', zone: '约饭', scenes: [[27335706, '食堂']] },
  { title: '公共实验楼', intro: '适合约同学讨论课题、实验和课程项目。', zone: '学习搭子', scenes: [[27335705, '视角一'], [27335708, '视角二']] },
  { title: '中央民族大学', intro: '约同学练口语，聊聊不同的校园文化。', zone: '语言搭子', scenes: [[27335350, '民大']] },
  { title: '北京邮电大学', intro: '约同学聊技术、组电竞小队或一起做游戏。', zone: '娱乐搭子', scenes: [[27335716, '北邮']] },
  { title: '电子科技大学', intro: '找伙伴交流科创项目、一起准备比赛。', zone: '其他搭子', scenes: [[27335715, '电科']] },
  { title: '学生会堂', intro: '想排练乐队、舞蹈或参加演出，可以在这里约同伴。', zone: '娱乐搭子', scenes: [[27335714, '学生会堂']] },
  { title: '学生生活 1 区', intro: '从生活区出发，找顺路拼车的同学。', zone: '拼车', scenes: [[27335351, '生活一区']] },
  { title: '学生生活 2 区', intro: '约室友和同学一起拼单购买日用品。', zone: '拼单', scenes: [[27335352, '生活二区']] },
  { title: '生活区出发站', intro: '约校园周边骑行、散步和周末出游。', zone: '旅行搭子', scenes: [[27335712, '生活区鸟瞰'], [27335711, '教师公寓']] },
]

export function ClassicGuide({ choosePlace, onClose, onMatch }: {
  choosePlace: boolean
  onClose: () => void
  onMatch: (zone: ZoneId) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const placesHeading = useRef<HTMLHeadingElement>(null)
  const [place, setPlace] = useState<Place | null>(null)
  const [angle, setAngle] = useState(0)
  const view = place ?? aerial
  const url = 'https://www.720yun.com/vr/5dejtgefzu6?s=' + view.scenes[angle][0]
  const destination = ALL_PLACES.find(zone => zone.id === place?.zone)

  useEffect(() => { dialog.current?.showModal() }, [])
  useEffect(() => {
    if (choosePlace) placesHeading.current?.focus({ preventScroll: true })
  }, [choosePlace])

  function show(next: Place | null) {
    setPlace(next)
    setAngle(0)
  }

  return (
    <dialog className="classic-guide" ref={dialog} aria-labelledby="classic-guide-title" onClose={onClose}>
      <header>
        {place ? <button onClick={() => show(null)}><IconChevronLeft />全部地点</button> : <span />}
        <h2 id="classic-guide-title">云游黎安</h2>
        <button onClick={() => dialog.current?.close()}><IconUsers />寻找搭子</button>
      </header>
      <div className="classic-guide-scroll">
        <div className="classic-pano">
          <iframe key={url} src={url} title={view.title + ' · 360° 实景'}
            allowFullScreen allow="fullscreen; gyroscope; accelerometer; xr-spatial-tracking" />
        </div>
        <nav aria-label="实景视角">
          {view.scenes.map(([id, label], index) => <button key={id}
            aria-pressed={angle === index} onClick={() => setAngle(index)}>{label}</button>)}
          <a href={url} target="_blank" rel="noopener noreferrer" aria-label="在 720 云打开"><IconExternalLink /></a>
        </nav>
        {place ? <section className="classic-spot">
          <h3>{place.title}</h3>
          <p>{place.intro}</p>
        </section> : <section className="classic-spot">
          <h3 ref={placesHeading} tabIndex={-1}>选择你们要集合的地点</h3>
          <div className="classic-place-list">
            {places.map(spot => <button key={spot.title} onClick={() => show(spot)}>
              <IconMapPin /><span>{spot.title}</span><IconChevronRight />
            </button>)}
          </div>
        </section>}
      </div>
      {place && destination && <footer>
        <p>将在组队大厅进入「{destination.place}」</p>
        <button onClick={() => { onMatch(place.zone); dialog.current?.close() }}><IconUsers />前往匹配搭子</button>
      </footer>}
    </dialog>
  )
}
