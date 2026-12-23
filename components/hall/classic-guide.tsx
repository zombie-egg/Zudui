'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { IconBox, IconChevronLeft, IconChevronRight, IconExternalLink, IconMapPin, IconUsers } from '@tabler/icons-react'
import { places, type Place } from '@/lib/meeting-places'
import './classic-guide.css'

const aerial = { title: '黎安园区航拍', scenes: [[27335710, '园区鸟瞰'], [27335717, '教学区鸟瞰'], [27335712, '生活区鸟瞰']] as [number, string][] }

export function ClassicGuide({ onClose, onMatch }: {
  onClose: () => void
  onMatch: (place: Place) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const overview = useRef({ angle: 0, scrollTop: 0 })
  const [place, setPlace] = useState<Place | null>(null)
  const [angle, setAngle] = useState(0)
  const view = place ?? aerial
  const url = 'https://www.720yun.com/vr/5dejtgefzu6?s=' + view.scenes[angle][0]

  useEffect(() => { dialog.current?.showModal() }, [])
  useLayoutEffect(() => {
    if (!place && scroll.current) scroll.current.scrollTop = overview.current.scrollTop
  }, [place])

  function show(next: Place) {
    overview.current = { angle, scrollTop: scroll.current?.scrollTop ?? 0 }
    setPlace(next)
    setAngle(0)
  }

  function goBack() {
    if (!place) {
      dialog.current?.close()
      return
    }
    setPlace(null)
    setAngle(overview.current.angle)
  }

  return (
    <dialog className="classic-guide" ref={dialog} aria-labelledby="classic-guide-title" onClose={onClose}>
      <header>
        <button type="button" onClick={goBack}><IconChevronLeft aria-hidden="true" />返回</button>
        <h2 id="classic-guide-title">云游黎安</h2>
      </header>
      <div className="classic-guide-scroll" key={place?.title ?? "aerial"} ref={scroll}>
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
          {place.title === '图书馆' && (
            <Link prefetch={false} className="library-entry" href="/library#guide" target="_blank" rel="noopener">
              <IconBox aria-hidden="true" />进入 3D 图书馆<IconChevronRight aria-hidden="true" />
            </Link>
          )}
        </section> : <section className="classic-spot">
          <h3>选择你们要集合的地点</h3>
          <div className="classic-place-list">
            {places.map(spot => <button key={spot.title} onClick={() => show(spot)}>
              <IconMapPin /><span>{spot.title}</span><IconChevronRight />
            </button>)}
          </div>
        </section>}
      </div>
      {place && <footer>
        <p>查看在「{place.title}」碰面的同学和组队邀请</p>
        <button onClick={() => { onMatch(place); dialog.current?.close() }}><IconUsers />前往匹配搭子</button>
      </footer>}
    </dialog>
  )
}
