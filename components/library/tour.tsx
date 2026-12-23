'use client'

import { useEffect, useState, useRef, type PointerEvent } from 'react'
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  BookOpen,
  Crosshair,
  DoorOpen,
  Footprints,
  Fullscreen,
  GalleryVerticalEnd,
  Landmark,
  LibraryBig,
  Map,
  PanelTop,
  Plane,
  RotateCcw,
  ScanLine,
  Shrink,
  Coffee,
  X,
} from 'lucide-react'
import type { createViewer, Place } from './viewer'
import './tour.css'

const stops = [
  ['aerial', '图书馆外观', Plane],
  ['gate', '正门广场', Landmark],
  ['foyer', '入馆大厅', DoorOpen],
  ['hall', '中央中庭', PanelTop],
  ['stair', '螺旋楼梯', GalleryVerticalEnd],
  ['balcony', '二层回廊', BookOpen],
  ['reading', '报刊阅览区', LibraryBig],
  ['cafe', '文创咖啡区', Coffee],
  ['loan', '自助借阅区', ScanLine],
] as const

type Viewer = ReturnType<typeof createViewer>
type Position = { x: number; z: number; angle: number }
function Plan({ pos, spot, go }: { pos: Position; spot: Place; go: (p: Place) => void }) {
  return (
    <div className="li-plan">
      <svg viewBox="0 0 340 284" aria-hidden="true">
        <rect
          x="10"
          y="12"
          width="320"
          height="260"
          rx="16"
          fill="#f4efe6"
          stroke="#c7bda9"
          strokeWidth="2"
        />
        <path
          fill="#e5d9c6"
          d="M12 14H93V96H12ZM248 14H328V66H248ZM12 225H87V270H18Q12 270 12 264ZM253 225H328V264Q328 270 322 270H253Z"
        />
        <rect x="22" y="121" width="57" height="87" rx="6" fill="#cadcce" />
        <rect x="260" y="79" width="56" height="132" rx="6" fill="#cadcce" />
        <rect x="106" y="23" width="127" height="42" rx="6" fill="#e5c5ac" />
        <rect
          x="101"
          y="83"
          width="138"
          height="115"
          rx="23"
          stroke="#94b3a1"
          fill="#fbfaf5"
          strokeDasharray="4 3"
        />
        <rect x="151" y="91" width="38" height="9" rx="4" fill="#d8d2bc" />
        <circle cx="117" cy="106" r="16" fill="#dbe5d5" />
        {[...Array(8)].map((_, i) => (
          <rect key={i} x={141 + i * 7.8} y="237" height="10" width="3" rx="1" fill="#bbbaa6" />
        ))}
        {spot !== 'gate' && spot !== 'aerial' && spot !== 'balcony' && (
          <g
            transform={`translate(${170 + pos.x * 5} ${142 + pos.z * 5}) rotate(${(-pos.angle * 180) / Math.PI})`}
          >
            <path d="M0 0L-19 -27Q0 -40 19 -27Z" fill="#147862" opacity=".25" />
            <circle r="6" stroke="white" strokeWidth="2" fill="#116b52" />
          </g>
        )}
      </svg>
      {(
        [
          ['hall', 50, 51, '中庭'],
          ['loan', 85, 52, '借阅区'],
          ['reading', 15, 57, '阅览区'],
          ['cafe', 50, 15, '文创咖啡区'],
          ['foyer', 50, 78, '入馆大厅'],
          ['stair', 34, 36, '旋梯'],
        ] as const
      ).map(([id, x, y, label]) => (
        <button
          key={id}
          style={{ left: x + '%', top: y + '%' }}
          onClick={() => go(id)}
          aria-current={id === spot ? 'location' : undefined}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

export function LibraryTour() {
  const canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<Viewer | null>(null)
  const map = useRef<HTMLDialogElement>(null),
    root = useRef<HTMLElement>(null),
    rail = useRef<HTMLElement>(null)
  const [place, setPlace] = useState<Place>('hall')
  const [loading, setLoading] = useState(true),
    [failure, setFailure] = useState(false)
  const [full, setFull] = useState(false),
    [canExpand, setCanExpand] = useState(false)
  const [pos, setPos] = useState<Position>({ x: 0, z: 0, angle: 0 })
  const index = stops.findIndex(([id]) => id === place)
  const out = index < 2
  const shortcut =
    place === 'gate'
      ? (['foyer', '进入馆内'] as const)
      : place === 'stair'
        ? (['balcony', '前往二层'] as const)
        : place === 'balcony'
          ? (['stair', '回到一层'] as const)
          : null
  useEffect(() => {
    let disposed = false
    const el = canvas.current!
    function screen() {
      setFull(!!document.fullscreenElement)
    }
    function lost() {
      setFailure(true)
    }
    function init() {
      setCanExpand(!!document.fullscreenEnabled)
      import('./viewer')
        .then(({ createViewer }) => {
          if (disposed) return
          const v = createViewer(
            el,
            () => setLoading(false),
            (x, z, angle, spot) => {
              setPos({ x, z, angle })
              setPlace(spot)
            },
          )
          engine.current = v
          v.show('hall')
        })
        .catch((e) => {
          console.error(e)
          if (!disposed) lost()
        })
    }
    const tick = requestAnimationFrame(init)
    el.addEventListener('webglcontextlost', lost)
    document.addEventListener('fullscreenchange', screen)
    return () => {
      disposed = true
      cancelAnimationFrame(tick)
      el.removeEventListener('webglcontextlost', lost)
      document.removeEventListener('fullscreenchange', screen)
      engine.current?.dispose()
      engine.current = null
    }
  }, [])
  useEffect(() => {
    const tab = rail.current?.querySelector<HTMLElement>('[aria-current]')
    const strip = rail.current
    if (tab && strip)
      strip.scrollTo({
        left: tab.offsetLeft - strip.clientWidth / 2 + tab.clientWidth / 2,
        behavior: 'instant',
      })
  }, [place])
  function go(id: Place) {
    if (!engine.current) return
    if (map.current?.open) map.current.close()
    setPlace(id)
    setLoading(true)
    requestAnimationFrame(() => {
      try {
        engine.current?.show(id)
      } catch (e) {
        console.error(e)
        setFailure(true)
      }
    })
  }
  function steer(e: PointerEvent<HTMLDivElement>) {
    const joy = e.currentTarget
    if (e.type === 'pointerdown') joy.setPointerCapture(e.pointerId)
    if (!joy.hasPointerCapture(e.pointerId)) return
    const box = joy.getBoundingClientRect()
    const x = e.clientX - box.left - box.width / 2,
      y = e.clientY - box.top - box.height / 2,
      r = box.width * 0.34
    const scale = Math.max(r, Math.hypot(x, y))
    joy.style.setProperty('--x', (x * r) / scale + 'px')
    joy.style.setProperty('--y', (y * r) / scale + 'px')
    engine.current?.stick(x / scale, y / scale)
  }
  function stop(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.style.removeProperty('--x')
    e.currentTarget.style.removeProperty('--y')
    engine.current?.stick(0, 0)
  }
  return (
    <main ref={root} className="li-tour" aria-label="黎安图书馆三维漫游">
      <canvas ref={canvas} aria-label="图书馆 3D 实景模型，拖动环视，滚轮或双指缩放" />
      <div className="li-shade" />
      <header className="li-top">
        <a
          href="/campus.html"
          aria-label="返回导览"
          onClick={(e) => {
            if (location.hash === '#guide' && history.length === 1) {
              e.preventDefault()
              window.close()
            }
          }}
        >
          <ArrowLeft />
        </a>
        <div className="li-brand">
          <h1>黎安图书馆</h1>
          <span>LI’AN LIBRARY</span>
        </div>
        <div className="li-tools">
          <button
            onClick={() => {
              engine.current?.clearInput()
              map.current?.showModal()
            }}
            aria-label="导览图"
          >
            <Map />
            <span>导览图</span>
          </button>
          <button title="重置视角" aria-label="重置视角" onClick={() => go(place)}>
            <RotateCcw />
          </button>
          {canExpand && (
            <button
              aria-label={full ? '退出全屏' : '全屏'}
              title={full ? '退出全屏' : '全屏'}
              onClick={() => {
                if (full) void document.exitFullscreen()
                else void root.current?.requestFullscreen().catch(() => setCanExpand(false))
              }}
            >
              {full ? <Shrink /> : <Fullscreen />}
            </button>
          )}
        </div>
      </header>
      {failure ? (
        <div className="li-error">
          <LibraryBig size={36} />
          <b>暂时无法显示 3D 模型</b>
          <span>请开启浏览器硬件加速，或换用支持 WebGL 2 的浏览器。</span>
          <button onClick={() => location.reload()}>重新加载</button>
        </div>
      ) : (
        <>
          <div aria-hidden={!loading} className="li-loading">
            <LibraryBig />
            <span>正在打开空间</span>
          </div>
          {shortcut && (
            <button className="li-passage" onClick={() => go(shortcut[0])}>
              {place === 'gate' ? <DoorOpen /> : place === 'stair' ? <ChevronUp /> : <ChevronDown />}
              {shortcut[1]}
            </button>
          )}
          <div className="li-control">
            {!out && (
              <div
                onPointerDown={steer}
                onPointerMove={steer}
                onPointerUp={stop}
                onPointerCancel={stop}
                onLostPointerCapture={stop}
                className="li-stick"
                aria-label="拖动摇杆行走"
              >
                <ChevronLeft />
                <ChevronUp />
                <ChevronRight />
                <ChevronDown />
                <i />
              </div>
            )}
            <div className="li-caption" aria-live="polite">
              <div className="li-count">
                <span />
                {out ? '室外' : place === 'balcony' ? '2F' : '1F'}
                <i />
                {String(index + 1).padStart(2, '0')} / 09
              </div>
              <h2>{stops[index][1]}</h2>
            </div>
            <div className="li-help">
              {out ? <Crosshair /> : <Footprints />}
              <span>{out ? '拖动旋转　滚轮缩放' : '拖动环视　点击地面或 WASD 行走'}</span>
              <small>{out ? '拖动旋转 · 双指缩放' : '摇杆行走 · 拖动环视'}</small>
            </div>
            <div className="li-steps">
              <button
                onClick={() => go(stops[(index + stops.length - 1) % stops.length][0])}
                aria-label="上一站"
              >
                <ChevronLeft />
              </button>
              <button onClick={() => go(stops[(index + 1) % stops.length][0])} aria-label="下一站">
                <ChevronRight />
              </button>
            </div>
          </div>
          <nav ref={rail} aria-label="切换空间" className="li-rail">
            {stops.map(([id, title, Icon]) => (
              <button key={id} onClick={() => go(id)} aria-current={id === place ? 'location' : undefined}>
                <Icon />
                {title}
              </button>
            ))}
          </nav>
        </>
      )}
      <dialog
        className="li-map"
        ref={map}
        aria-label="图书馆导览图"
        onClick={(e) => {
          if (e.target === map.current) map.current.close()
        }}
      >
        <article>
          <header>
            <h2>馆内导览</h2>
            <button aria-label="关闭导览图" onClick={() => map.current?.close()}>
              <X />
            </button>
          </header>
          <p>{place === 'balcony' ? '当前位于二层 · 选择一层地点下楼' : '一层示意图 · 点击地点前往'}</p>
          <Plan pos={pos} spot={place} go={go} />
          <footer>
            {stops
              .filter(([id]) => ['aerial', 'gate', 'balcony'].includes(id))
              .map(([id, title, Icon]) => (
                <button key={id} onClick={() => go(id)}>
                  <Icon />
                  {title}
                </button>
              ))}
          </footer>
        </article>
      </dialog>
    </main>
  )
}
