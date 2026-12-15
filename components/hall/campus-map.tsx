'use client'

import Link from 'next/link'
import { usePlaceSwipe } from './use-place-swipe'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import {
  Atom, BookOpen, Car, ChevronLeft, ChevronRight, CirclePlay, Clapperboard, Cpu,
  Dumbbell, ExternalLink, FlaskConical, Footprints, Gamepad2, GraduationCap, Languages, ListFilter,
  LocateFixed, Map as MapIcon, MapPinned, MicVocal, Minus, Orbit, Palette, Plus, Sailboat, ScanLine,
  Search, ShoppingBag, Sparkles, Trophy, UsersRound, Utensils, Volleyball, Waves, X,
} from 'lucide-react'
import { ALL_PLACES, GROUPS, ZONES, atSite, type CampusGroup, type Zone, type ZoneId } from '@/lib/hall-zones'
import { useTeam } from '@/lib/store'
import { inviteStatus } from '@/lib/team'
import { MeSheet, PublishSheet, usePublish, ZoneInvitesSheet } from './hall-ui'
import './campus-map.css'

const icons = {
  library: BookOpen, class: GraduationCap, media: Clapperboard, bsu: Dumbbell, track: Footprints,
  pool: Waves, lab: FlaskConical, uestc: Cpu, bupt: Gamepad2, stage: MicVocal, muc: Languages, gym: Volleyball,
  shop: ShoppingBag, ride: Car, food: Utensils, plaza: Orbit, bay: Sailboat,
}
const groupIcons = { 全部: MapPinned, 学习: BookOpen, 运动: Trophy, 文艺: Palette, 科技: Atom, 生活: Utensils }
const panoUrl = (scene: number) => 'https://www.720yun.com/vr/5dejtgefzu6?s=' + scene
const priority: ZoneId[] = ['library','track','media','bsu','lab','pool','class','gym','food','bay','stage','bupt']

function SceneViewer({ site, close, enter, match }: {
  site: Zone
  close: () => void
  enter: () => void
  match?: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [scene, setScene] = useState(site.scenes[0][0])
  const [loaded, setLoaded] = useState<number>()
  const [slow, setSlow] = useState(false)
  useEffect(() => { ref.current?.showModal() }, [])
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 6500)
    return () => clearTimeout(timer)
  }, [scene])
  return <dialog className={match ? "la-pano la-place-view" : "la-pano"} ref={ref} onClose={close} aria-label={site.place + '实景'}>
    <div>
      <button aria-label="退出实景" onClick={() => ref.current?.close()}><ChevronLeft/>{site.place}</button>
      <a target="_blank" rel="noopener noreferrer" href={panoUrl(scene)}>在新页打开<ExternalLink size={16}/></a>
    </div>
    <div className="la-frame">
      {loaded !== scene && <section role="status">
        <ScanLine size={40} />
        {slow ? (match ? '实景加载较慢，可先查看地点介绍' : '720 云响应较慢，可先进入全图俯览') : '正在载入' + site.place + '实景…'}
        {slow && !match && <button onClick={enter}><MapIcon/>全图俯览</button>}
      </section>}
      <iframe key={scene} onLoad={() => setLoaded(scene)} title={site.place + ' · 720云实景'} src={panoUrl(scene)} allowFullScreen allow="fullscreen; gyroscope; accelerometer; xr-spatial-tracking" />
    </div>
    <footer>{site.scenes.map(([id, label]) => <button key={id} aria-pressed={id === scene} onClick={() => { if (scene !== id) { setSlow(false); setLoaded(undefined); setScene(id) } }}>{label}</button>)}</footer>
    {match && <section className="la-place-action" aria-label="集合地点介绍">
      <div><h3>{site.place}</h3><span>{site.short}</span></div>
      <p>{site.intro}</p>
      <button onClick={match}><UsersRound size={19}/>前往匹配搭子</button>
    </section>}
  </dialog>
}

export function Directory({ choose, close }: { choose: (z: Zone) => void; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  useEffect(() => { ref.current?.showModal() }, [])
  const hits = ALL_PLACES.filter(z => [z.place, z.short, z.group, z.intro, z.category, ...z.aliases, ...z.scenes.map(s => s[1])].join('').includes(query.trim()))
  return <dialog ref={ref} className="la-directory" onClose={close} aria-label="地点目录" onClick={e => {
    if (e.target === ref.current) ref.current?.close()
  }}>
    <section>
      <header><strong>校园地点</strong><button aria-label="关闭" onClick={() => ref.current?.close()}><X/></button></header>
      <label><Search size={19}/><input placeholder="搜索地点或活动，如游泳、拍摄" aria-label="搜索地点或活动" type="search" value={query} onChange={e => setQuery(e.target.value)}/></label>
      <div>
        {hits.map(z => {
          const Icon = icons[z.id]
          return <button key={z.id} data-group={z.group} onClick={() => { choose(z); ref.current?.close() }}>
            <span><Icon size={18}/></span>{z.place}<small>{z.short}</small><ChevronRight size={16}/>
          </button>
        })}
        {!hits.length && <p>没找到匹配地点，试试「运动」或「学习」。</p>}
      </div>
      <p>点位为游戏示意，实际环境请看 360° 实景。</p>
    </section>
  </dialog>
}

const aerialViews = ALL_PLACES[0].scenes

export function CampusOverview({ site, onHome, onReturn, onEnter }: {
  site: Zone
  onHome: () => void
  onReturn?: () => void
  onEnter: (z: Zone) => void
}) {
  const [detail, setDetail] = useState<Zone | null>(null)
  const [scene, setScene] = useState(aerialViews[0][0])
  const [showMap, setShowMap] = useState(false)
  return <section className="la-atlas la-overview la-guide" aria-label="云游黎安">
    <header>
      <button onClick={onHome}><ChevronLeft size={19}/>黎安漫游</button>
      <h2>云游黎安</h2>
      <button className="la-guide-return" onClick={() => onReturn ? onReturn() : onEnter(site)}><UsersRound size={16}/>寻找搭子</button>
    </header>
    <div className="la-overview-body">
      {showMap ? <div className="la-bird" role="group" aria-label="校园示意图">
        {ALL_PLACES.map((z, index) => (
          <button key={z.id} aria-label={'查看' + z.place} aria-current={site === z}
            style={{ left: z.px + '%', top: z.py + '%' }} onClick={() => setDetail(z)}>
            {index + 1}
          </button>
        ))}
      </div> : <div className="la-guide-aerial">
        {detail === null && <iframe key={scene} title="黎安园区 360° 航拍实景" src={panoUrl(scene)}
          allowFullScreen allow="fullscreen; gyroscope; accelerometer; xr-spatial-tracking" />}
      </div>}
      <div className="la-guide-actions" aria-label="航拍导览视角">
        {aerialViews.map(([id, label]) => <button key={id} aria-pressed={!showMap && id === scene}
          onClick={() => { setScene(id); setShowMap(false) }}>{label}</button>)}
        <button aria-pressed={showMap} onClick={() => setShowMap(true)}>示意图</button>
        {!showMap && <a href={panoUrl(scene)} target="_blank" rel="noopener noreferrer" aria-label="在 720 云打开航拍"><ExternalLink size={16}/></a>}
      </div>
      <div className="la-route">
        <div><h3>选择你们要集合的地点</h3><p>查看地点介绍和实景，选好后前往对应大厅。</p></div>
      </div>
      <div className="la-stops" role="group" aria-label="校园地点">
        {ALL_PLACES.map(z => {
          const Icon = icons[z.id]
          return <button key={z.id} aria-label={z.place} aria-current={z === site} onClick={() => setDetail(z)}>
            <Icon size={16}/><span>{z.place}</span><ChevronRight size={14}/>
          </button>
        })}
      </div>
    </div>
    {detail && <SceneViewer key={detail.id} site={detail} close={() => setDetail(null)}
      enter={() => setDetail(null)} match={() => { setDetail(null); onEnter(detail) }}/>}
  </section>
}

export function CampusMap({ initial, onEnter }: { initial: Zone; onEnter: (z: Zone) => void }) {
  const { userName, invites, unread, unreadMessages } = useTeam()
  const [site, setSite] = useState(initial)
  const [filter, setFilter] = useState<CampusGroup>('全部')
  const [overlay, setOverlay] = useState<'pano'|'directory'|'me'|'list'|null>(null)
  const [zoom, setZoom] = useState(1)
  const [size, setSize] = useState({ w: 1280, h: 720 })
  const [recenter, setRecenter] = useState(0)
  const publish = usePublish()
  const viewport = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null)
  const notifications = unread + unreadMessages
  const active = invites.filter(i => atSite(i, site) && inviteStatus(i) === '招募中').length
  const places = filter === '全部' ? ALL_PLACES : ZONES.filter(z => z.group === filter)
  const SiteIcon = icons[site.id]
  const index = places.findIndex(p => p.id === site.id)
  const small = size.w < 760 || size.h < 591
  const width = Math.round(Math.max(size.w, size.h * 16 / 9, small ? 1080 : 1150) * zoom)
  const height = Math.round(width * 9 / 16)
  const pad = small ? 140 : 75

  useLayoutEffect(() => {
    const el = viewport.current!
    const resize = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    const el = viewport.current!
    const x = width * site.px / 100
    const y = height * site.py / 100
    const maxTop = height + pad - size.h
    const focus = zoom > 1 || width > size.w * 1.12 || x - (width - size.w) / 2 < 180 || x - (width - size.w) / 2 > size.w - 162
    const targetY = small ? size.h * .46 : size.h * .52
    const top = focus || y > size.h - 182 || y < 160 ? y - targetY : 0
    el.scrollTo({
      left: focus ? x - size.w / 2 : (width - size.w) / 2,
      top: Math.min(maxTop, Math.max(0, top)),
      behavior: recenter && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant',
    })
  }, [site, width, height, size, zoom, recenter, pad, small])

  // 地图平移时，收起会被顶部栏、底部卡片和工具挡住的次要标记。
  useLayoutEffect(() => {
    const root = viewport.current!
    const map = root.parentElement!
    const obstacles = Array.from(map.querySelectorAll('.la-header, .la-info, .la-tools, .la-filters, .la-new'), e => e.getBoundingClientRect())
    const markers = Array.from(root.querySelectorAll<HTMLElement>('.la-pin[aria-pressed=false]'))
    function avoid() {
      const states = markers.map(m => {
        const r = m.getBoundingClientRect()
        return obstacles.some(o => o.left < r.right + 3 && o.right > r.left - 3 && o.top < r.bottom && o.bottom > r.top)
      })
      markers.forEach((m, i) => { m.style.visibility = states[i] ? 'hidden' : '' })
    }
    root.querySelector<HTMLElement>('.la-pin[aria-pressed=true]')?.style.removeProperty('visibility')
    avoid()
    root.addEventListener('scroll', avoid, { passive: true })
    return () => root.removeEventListener('scroll', avoid)
  }, [size, site, filter, zoom])

  function select(z: Zone, group: CampusGroup = filter) {
    setSite(z)
    setFilter(group)
    setRecenter(n => n + 1)
  }
  function cycle(step: number) {
    select(places[(index + step + places.length) % places.length])
  }

  // 高优先级锚点先排，缩小时将过近的次级点收进目录，选中地点始终可见。
  const pins: Zone[] = []
  for (const z of [site, ...places.filter(p => p !== site)]) {
    if (filter === '全部' && z !== site && zoom === 1 && !priority.includes(z.id)) continue
    if (pins.some(p => Math.abs(z.px - p.px) * width / 100 < (small ? 132 : 169)
      && Math.abs(z.py - p.py) * height / 100 < (small ? 74 : 91))) continue
    pins.push(z)
  }
  const swipe=usePlaceSwipe(cycle)
  const close = () => setOverlay(null)
  return <div className="la-atlas">
    <div className="la-viewport" ref={viewport}
      onPointerDown={e => {
        if (e.pointerType !== 'mouse' || e.button || (e.target as HTMLElement).closest('button')) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { x:e.clientX, y:e.clientY, left:e.currentTarget.scrollLeft, top:e.currentTarget.scrollTop }
      }}
      onPointerMove={e => {
        const d = drag.current
        if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return
        e.currentTarget.scrollTo(d.left + d.x - e.clientX, d.top + d.y - e.clientY)
      }}
      onLostPointerCapture={() => { drag.current = null }}>
      <div className="la-land" style={{ width, height, '--pad': pad + 'px' } as CSSProperties}>
        {pins.map(z => {
          const Icon = icons[z.id]
          return <button key={z.id} className="la-pin" data-group={z.group} aria-pressed={site === z} aria-label={z.place}
            style={{ left: z.px + '%', top: z.py + '%' }} onClick={() => select(z)}>
            <span className="la-label"><i><Icon/></i>{z.place}</span><span className="la-stem"/><span className="la-mark"/>
          </button>
        })}
      </div>
    </div>
    <div className="la-shade"/>
    <header className="la-header">
      <div className="la-brand">
        <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M34 2 8 43l23-5zM5 49l55-8-15 13-29 3z" fill="white"/><path d="m39 13-4 25 19-3z" fill="#ffda71"/><path d="m52 2 2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#fff3a7"/></svg>
        <div>黎安漫游<small>LI’AN CAMPUS{process.env.NEXT_PUBLIC_ZUDUI_PREVIEW === '1' && ' · 2.1'}</small></div>
      </div>
      <nav>
        <button className="la-glass la-guide-entry" onClick={() => onEnter(site)}><MapIcon/>云游黎安</button>
        <Link className="la-glass" href="/match" aria-label="一键匹配"><Sparkles/>一键匹配</Link>
        <button className="la-avatar" aria-label="我的设置" onClick={() => setOverlay('me')}>{userName.slice(0, 1)}{notifications > 0 && <i/>}</button>
      </nav>
    </header>
    <nav className="la-filters la-glass" aria-label="活动筛选">
      {GROUPS.map(g => {
        const Icon = groupIcons[g]
        return <button key={g} aria-pressed={filter === g} onClick={() => g === filter && g !== '全部' ? cycle(1) : select(g === '全部' || site.group === g ? site : ZONES.find(z => z.group === g)!, g)}>
          <Icon/>{g}
        </button>
      })}
    </nav>
    <aside className="la-tools">
      <button className="la-glass" onClick={() => setOverlay('directory')} aria-label="地点目录"><ListFilter/><span>地点</span></button>
      <div className="la-glass">
        <button aria-label="放大地图" disabled={zoom >= 2} onClick={() => setZoom(zoom + .25)}><Plus/></button>
        <button aria-label="缩小地图" disabled={zoom <= 1} onClick={() => setZoom(zoom - .25)}><Minus/></button>
      </div>
      <button aria-label="回到所选地点" className="la-glass" onClick={() => { setZoom(1); select(site) }}><LocateFixed/></button>
    </aside>
    <section {...swipe} className="la-info la-glass" aria-label="地点信息" data-group={site.group}>
      <div className="la-summary">
        <div className="la-symbol"><SiteIcon/></div>
        <div className="la-copy" aria-live="polite">
          <div><h2>{site.place}</h2><strong>{site.short}</strong></div>
          <p>{site.intro}</p>
        </div>
        <div className="la-cycle">
          <button aria-label="上一个地点" onClick={() => cycle(-1)}><ChevronLeft/></button>
          <button aria-label="下一个地点" onClick={() => cycle(1)}><ChevronRight/></button>
        </div>
      </div>
      <button className="la-choose-spot" onClick={() => onEnter(site)}><MapPinned size={16}/>选择你们要集合的地点<ChevronRight size={15}/></button>
      <div className="la-actions">
        <button onClick={() => setOverlay('pano')}><ScanLine/>360° 实景</button>
        <button onClick={() => setOverlay('list')}><UsersRound/>找搭子{active > 0 && <b>{active}</b>}</button>
        <button onClick={() => onEnter(site)}><CirclePlay/>进入场景</button>
      </div>
    </section>
    <button aria-label="发起组队" className="la-new la-glass" onClick={() => publish.open(site)}><Plus/><span>发起组队</span></button>
    {overlay === 'directory' && <Directory choose={z => select(z, '全部')} close={close}/>}
    {overlay === 'pano' && <SceneViewer site={site} close={close} enter={() => onEnter(site)}/>}
    <ZoneInvitesSheet zone={overlay === 'list' ? site.id : null} onClose={close} onPublish={() => { close(); publish.open(site) }}/>
    <PublishSheet site={publish.site} onClose={publish.close}/>
    <MeSheet open={overlay === 'me'} onClose={close}/>
  </div>
}
