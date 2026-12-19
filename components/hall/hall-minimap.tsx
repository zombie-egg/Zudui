'use client'

import { memo, useEffect, useRef, useState, type RefObject } from 'react'
import { IconMap, IconMaximize, IconX } from '@tabler/icons-react'

import { mapBuildings, mapDestinations, mapPose } from '@/lib/hall-map'
import { ALL_PLACES, type ZoneId } from '@/lib/hall-zones'
import type { HallEngine } from './hall-engine'
import './hall-minimap.css'

// 在校园两侧留出指示牌，线的另一端才是实际入口。坐标和小地图使用同一投影。
const signs: Record<ZoneId, [number, number]> = {
  运动搭子: [-18, -109], 娱乐搭子: [-108, -37], 学习搭子: [27, -93],
  考研搭子: [72, -77], 语言搭子: [-88, 7], plaza: [58, -33],
  拼单: [-67, 51], 拼车: [101, 2], 旅行搭子: [-22, 80],
  约饭: [23, 108], 其他搭子: [106, 46],
}

const streets = [-30, -9.5, 12.5, 35.5].map(z => 'M-128 ' + z + 'h256').join('') +
  [-106, -80, -54, -27, 11, 44, 72, 102.5].map(x => 'M' + x + ' -30v65.5').join('')

const grounds = [
  [-19.5, [-119, -93, -40.5, -15, 1, 27.5, 58, 93], 12, 9],
  [1.5, [-67, -16.5, 19.5, 33.5, 117], 11, 10],
  [19.5, [-124, -114, -96, -90, -67, -46, -36, -21, 4.5, 58, 87, 117], 5, 5],
  [28.5, [-124, -114, -96, -90, -67, -46, -36, -21, 4.5, 87, 117], 5, 5],
  [43, [-40, -20, -13.5, -7, -.5], 5, 5],
] as const

// 静态图层只绘制一次。屏幕方向和大厅摇杆一致，移动时仅平移整张图。
const Terrain = memo(function Terrain() {
  return <g transform="rotate(45)">
    <path fill="#80b676" d="M-205 -60h410v265h-410z" />
    <path fill="#a3c97b" d="M-180 -50H180L156 14 144 48 90 64 33 48 -12 62 -88 50 -141 65z" />
    <path fill="#cae28d" d="M-129 -52h258v99h-258z" />
    <path fill="#f9df9d" d="M-152 -64h304v15h-304z" />
    <path fill="#71d8d1" stroke="#d5fff0" strokeWidth="2" d="M-205 -204H205V-57L90 -54 30 -56 -62 -52 -205 -56z" />
    <path fill="#50b7cd" d="M-205 -204H205V-73L112 -66 53 -77 -14 -62 -70 -65 -205 -61z" />
    <path stroke="#acf3ec" strokeWidth="1.2" d="M-132 -73h11m37 -6h19m26 9h9m21 -17h12m16 13h6m46 -9h22m-105 -21h8m72 -21h14" />
    <path stroke="#b58051" strokeWidth="4" d="M-98 -49v-24m-6 2h12" />
    <path stroke="#fff1c5" strokeWidth="7" d={streets} />
    <path stroke="#ab9c87" strokeWidth="4.6" d={streets} />
    <path stroke="#ffdf93" strokeDasharray="3 2" strokeWidth=".8" d={streets} />
    {grounds.map(([z, xs, w, h]) => <g key={z}>
      {xs.map(x => <rect key={x} x={x-w/2} y={z-h/2} width={w} height={h}
        fill={z > 13 ? '#e9af72' : '#e59369'} stroke="#ffefc1" strokeWidth="1.3" />)}
    </g>)}
    {Object.entries(mapBuildings).map(([id, b]) => <g key={id} transform={`translate(${b.x} ${b.z})`}>
      <rect x={-b.w/2} y={-b.d/2} width={b.w} height={b.d} fill="#fdf2ca" stroke="#946553" />
      <rect x={-b.w/2+1.6} y={-b.d/2+1.6} width={b.w-3.2} height={b.d-3.2}
        rx={id === 'stadium' ? 6 : 0} fill={id === 'pool' ? '#4bbce2' : '#638c9f'} />
      <path d="M-3 0h6" stroke="#b3e0db" strokeWidth="2" />
    </g>)}
    <rect x="76" y="-5" width="22" height="13" rx="6.5" fill="#73ae64" stroke="#d78258" strokeWidth="3" />
    <path fill="#fff1ca" stroke="#dfa764" strokeWidth="1.5" d="M-17 17h14v14h-14zM15 17h25v14H15z" />
    <path stroke="#91abab" strokeWidth="3" d="M19 20v7m6 -7v7m6 -7v7m6 -7v7" />
    <circle cy="1.5" r="8.5" fill="#ffe1a0" stroke="#fff4d7" strokeWidth="2" />
    <circle cy="1.5" r="4.5" fill="#68c6d2" stroke="#d7ac6b" />
    <path stroke="#669c56" strokeWidth="4" strokeLinecap="round" strokeDasharray=".5 6"
      d="M-126 -45h53M-6 -40h126M-119 42h60M18 42h99M-9 -3v9M7 -3v9" />
  </g>
})

function Arrow() {
  return <>
    <circle r="10" fill="#254657" opacity=".2" />
    <path d="M0 -8 6.6 6 0 3.6 -6.6 6Z" fill="#ef5035" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" />
  </>
}

export const HallMinimap = memo(function HallMinimap({ engine, onTeleport }: {
  engine: RefObject<HallEngine | null>
  onTeleport: (id: ZoneId) => void
}) {
  const pan = useRef<SVGGElement>(null)
  const arrow = useRef<SVGGElement>(null)
  const location = useRef<HTMLSpanElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [overview, setOverview] = useState<ReturnType<typeof mapPose> | null>(null)

  useEffect(() => engine.current?.watchMap((x, z, dir) => {
    const p = mapPose({ x, z, dir })
    pan.current?.setAttribute('transform', `translate(${-p.x} ${-p.y})`)
    arrow.current?.setAttribute('transform', `rotate(${p.heading})`)
    if (location.current && location.current.textContent !== p.label) location.current.textContent = p.label
  }), [engine])

  function expand() {
    const pose = engine.current?.myPose()
    if (!pose) return
    engine.current?.setInput(0, 0)
    setOverview(mapPose(pose))
    dialog.current?.showModal()
  }

  return <>
    <button type="button" className="hall-minimap" aria-label="展开校园小地图" aria-haspopup="dialog" onClick={expand}>
      <svg aria-hidden="true" viewBox="-42 -32 84 64" preserveAspectRatio="xMidYMid slice">
        <g ref={pan}>
          <Terrain />
          {mapDestinations.map(d => <circle key={d.id} cx={d.x} cy={d.y} r="2.6" stroke="#67452e" strokeWidth="1.3" fill="#ffda4c" />)}
        </g>
        <g ref={arrow}><Arrow /></g>
      </svg>
      <IconMaximize aria-hidden="true" />
      <span ref={location}>校园地图</span>
    </button>
    <dialog className="campus-map" aria-labelledby="campus-map-title" ref={dialog} onClose={() => setOverview(null)}
      onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
      <header>
        <IconMap aria-hidden="true" />
        <h2 id="campus-map-title">校园地图</h2>
        <button type="button" aria-label="关闭地图" onClick={() => dialog.current?.close()}><IconX /></button>
      </header>
      {overview && <>
        <div className="campus-map-board">
          <svg viewBox="-134 -134 268 268" aria-hidden="true">
            <Terrain />
            {mapDestinations.map(d => <g key={d.id} stroke="#5b4131" strokeWidth="1.3">
              <line x1={d.x} y1={d.y} x2={signs[d.id][0]} y2={signs[d.id][1]} />
              <circle cx={d.x} cy={d.y} r="2.9" fill="#ffda4c" />
            </g>)}
            <g transform={`translate(${overview.x} ${overview.y}) rotate(${overview.heading})`}><Arrow /></g>
          </svg>
          {ALL_PLACES.map(p => {
            const [x, y] = signs[p.id]
            return <button type="button" key={p.id} aria-label={`传送到${p.place}`}
              aria-current={overview.label === p.place ? 'location' : undefined}
              style={{ left: `${50 + x / 2.68}%`, top: `${50 + y / 2.68}%` }}
              onClick={() => { dialog.current?.close(); onTeleport(p.id) }}>
              <span>{p.short}</span>
            </button>
          })}
        </div>
        <footer><strong>{overview.label}</strong>点击地点直接传送</footer>
      </>}
    </dialog>
  </>
})
