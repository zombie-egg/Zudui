'use client'

import { useEffect, useRef, useState } from 'react'

import type { CoverScene } from './cover-scene'

// 进入大厅前的像素封面：用大厅同款积木实时渲染的试验区地标。点击 / 触摸 / 任意键后淡出，大厅在下面提前加载
export function HallCover() {
  const [state, setState] = useState<'show' | 'leaving' | 'gone'>('show')
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (state !== 'show') return
    const key = () => setState('leaving')
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [state])

  // Returning null leaves this component mounted. Tear down its renderer after the fade.
  const gone = state === 'gone'
  useEffect(() => {
    if (gone) return
    let scene: CoverScene | null = null
    let cancelled = false
    import('./cover-scene').then(({ CoverScene }) => {
      if (!cancelled && host.current) scene = new CoverScene(host.current)
    })
    return () => {
      cancelled = true
      scene?.dispose()
    }
  }, [gone])

  if (gone) return null
  return (
    <div
      className='hall-cover'
      data-leaving={state === 'leaving' || undefined}
      role='button'
      tabIndex={0}
      aria-label='点击进入组队大厅'
      onPointerDown={() => setState('leaving')}
      onAnimationEnd={e => { if (e.animationName === 'hall-cover-out') setState('gone') }}
    >
      <div ref={host} className='hall-cover-stage' aria-hidden='true' />
      <div className='hall-cover-title'>
        <b>黎安校际组队大厅</b>
      </div>
      <p className='hall-cover-hint'>▶ 点击任意处进入大厅</p>
    </div>
  )
}
