'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { post } from '@/lib/auth'
import type { HallPlayer } from '@/lib/figure'
import { useTeam } from '@/lib/store'
import { ALL_PLACES, PLAZA, type Zone, type ZoneId } from '@/lib/hall-zones'
import { CampusMap, CampusOverview } from './campus-map'
import { Button } from '@/registry/new-york-v4/ui/button'
import type { HallEngine } from './hall-engine'
import { HallTop, MeSheet, PlayerSheet, PublishSheet, ZoneBanner, ZoneInvitesSheet, usePublish } from './hall-ui'

const SYNC_MS = 500
const EMOTES = [
  { id: 'wave', label: '挥手', icon: '👋' },
  { id: 'heart', label: '比心', icon: '💗' },
  { id: 'laugh', label: '大笑', icon: '😄' },
  { id: 'star', label: '闪亮', icon: '✨' },
] as const

type Snapshot = { ok: boolean; me: string; players: HallPlayer[]; emotes: { id: string; emote: string; at: number }[]; now?: number; error?: string }

// 单指摇杆：手指按下处就是摇杆中心，拖动方向即移动方向；轻点不拖动则视为点选角色
function useJoystick(engine: React.RefObject<HallEngine | null>, onTap: (x: number, y: number) => void) {
  const [stick, setStick] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null)
  const state = useRef<{ id: number; x: number; y: number; moved: boolean; at: number } | null>(null)
  const R = 43

  const down = useCallback((e: React.PointerEvent) => {
    if (state.current) return
    ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
    state.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, at: performance.now() }
  }, [])
  const move = useCallback((e: React.PointerEvent) => {
    const s = state.current
    if (!s || s.id !== e.pointerId) return
    let dx = e.clientX - s.x
    let dy = e.clientY - s.y
    const len = Math.hypot(dx, dy)
    if (!s.moved && len < 4) return
    s.moved = true
    if (len > R) {
      dx = (dx / len) * R
      dy = (dy / len) * R
    }
    const rect = e.currentTarget.getBoundingClientRect()
    setStick({ x: s.x - rect.left, y: s.y - rect.top, dx, dy })
    engine.current?.setInput(dx / R, dy / R)
  }, [engine])
  const up = useCallback((e: React.PointerEvent) => {
    const s = state.current
    if (!s || s.id !== e.pointerId) return
    state.current = null
    setStick(null)
    engine.current?.setInput(0, 0)
    if (e.type==='pointerup' && !s.moved && performance.now() - s.at < 400) onTap(e.clientX, e.clientY)
  }, [engine, onTap])

  // 电脑上也可以用方向键或 WASD
  useEffect(() => {
    const keys = new Set<string>()
    const apply = () => {
      const x = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0)
      const y = (keys.has('ArrowDown') || keys.has('s') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('w') ? 1 : 0)
      const l = Math.hypot(x, y) || 1
      engine.current?.setInput(x / l, y / l)
    }
    const kd = (e: KeyboardEvent) => {
      if (document.querySelector('.hall-root[inert]')) return
      if ((e.target as HTMLElement)?.closest?.('input, textarea, dialog, [role="dialog"]') || e.metaKey || e.ctrlKey || e.altKey) return
      if(e.repeat)return
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(k)) return
      e.preventDefault()
      keys.add(k)
      apply()
    }
    const ku = (e: KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      if (keys.delete(k)) apply()
    }
    const reset = () => {
      keys.clear()
      state.current=null
      setStick(null)
      apply()
    }
    window.addEventListener('blur', reset)
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    return () => {
      window.removeEventListener('blur', reset)
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
    }
  }, [engine])

  return { stick, handlers: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up } }
}

export function HallGame() {
  const [place, setPlace] = useState<Zone>(ALL_PLACES[1])
  const [screen, setScreen] = useState<'home' | 'overview' | 'pixel'>('home')
  function show(next: typeof screen, site: Zone) {
    setPlace(site)
    setScreen(next)
  }
  if (screen === 'overview') return <CampusOverview site={place} onHome={() => setScreen('home')} onEnter={z => show('pixel', z)} />
  if (screen === 'pixel') return <Walk start={place} onHome={z => show('home', z)} />
  return <CampusMap initial={place} onEnter={z => show('overview', z)} />
}

function Walk({ start, onHome }: { start: Zone; onHome: (z: Zone) => void }) {
  const [overview, setOverview] = useState(false)
  const router = useRouter()
  const { userId, sendMessage } = useTeam()
  const teleportRef = useRef<(id: ZoneId) => void>(() => {})
  const host = useRef<HTMLDivElement>(null)
  const engine = useRef<HallEngine | null>(null)
  const [players, setPlayers] = useState<HallPlayer[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [nearby, setNearby] = useState<string | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [zone, setZone] = useState<ZoneId | null>(null)
  const [listZone, setListZone] = useState<ZoneId | null>(null)
  const [meOpen, setMeOpen] = useState(false)
  const publish = usePublish()
  const sync = useRef<() => void>(() => {})
  const pendingEmote = useRef<string | undefined>(undefined)
  const greeted = useRef(new Set<string>())

  const apply = useCallback((s: Snapshot) => {
    if (!s.ok) return
    setPlayers(s.players)
    // 表情时间是服务端时钟，换算成本机时钟再交给引擎，手机时间不准也能正常显示别人的表情
    const skew = s.now ? Date.now() - s.now : 0
    engine.current?.setPlayers(s.players, s.me, s.emotes.map((e) => ({ ...e, at: e.at + skew, key: e.at })))
  }, [])

  // 创建场景：three.js 只在浏览器里按需加载，不影响其他页面的体积
  useEffect(() => {
    let alive = true
    let eng: HallEngine | null = null
    ;(async () => {
      try {
        const [{ HallEngine }, r] = await Promise.all([import('./hall-engine'), fetch('/api/hall', { cache: 'no-store' })])
        const s = (await r.json()) as Snapshot
        if (!alive || !host.current) return
        if (!s.ok) throw new Error(s.error)
        eng = new HallEngine(host.current, {
          onSelect: (id) => setSelected(id),
          onNearby: (id) => setNearby(id),
          onZone: (id) => setZone(id),
          onTeleport: (id) => teleportRef.current(id),
        })
        engine.current = eng
        apply(s)
        eng.teleport(start.id)
        setStatus('ready')
      } catch (e) {
        if (alive) {
          setStatus('error')
          toast.error(e instanceof Error && e.message ? e.message : '大厅加载失败，请稍后再试')
        }
      }
    })()
    return () => {
      alive = false
      eng?.dispose()
      engine.current = null
    }
  }, [apply, start.id])

  // 位置同步：每 0.5 秒上报自己的位置并取回其他人的最新位置
  useEffect(() => {
    if (status !== 'ready') return
    let busy = false
    const tick = async () => {
      const pose = engine.current?.myPose()
      if (!pose || busy || document.visibilityState !== 'visible') return
      busy = true
      const emote = pendingEmote.current
      pendingEmote.current = undefined
      const r = await post('/api/hall', { type: 'move', ...pose, emote })
      busy = false
      if (r.ok) apply(r as unknown as Snapshot)
    }
    sync.current = () => void tick()
    void tick()
    const t = setInterval(tick, SYNC_MS)
    // 离开页面时告诉服务端下线；关闭标签页的情况由服务端 12 秒无心跳自动判定离线
    return () => {
      clearInterval(t)
      void post('/api/hall', { type: 'leave' })
    }
  }, [status, apply])

  const onTap = useCallback((x: number, y: number) => {
    const id = engine.current?.pick(x, y)
    if (id) {
      engine.current?.focus(id)
      setSelected(id)
    }
  }, [])
  const { stick, handlers } = useJoystick(engine, onTap)

  // 传送后立刻上报一次位置，别人马上就能看到你出现在新地方
  const teleport = useCallback((id: ZoneId) => {
    engine.current?.teleport(id)
    sync.current()
  }, [])
  useEffect(() => { teleportRef.current = teleport }, [teleport])
  const current = ALL_PLACES.find(p => p.id === zone) ?? start
  const publishHere = () => publish.open(zone ? current : PLAZA)

  function emote(id: string) {
    engine.current?.emote(id)
    pendingEmote.current = id
  }

  function greet(p: HallPlayer) {
    if (greeted.current.has(p.id)) {
      toast.info(`已经和 ${p.name} 打过招呼了，可以直接私信聊聊`)
      return
    }
    const r = sendMessage(p.id, `👋 嗨，我在组队大厅看到了你，想认识一下～`)
    if (r.ok) {
      greeted.current.add(p.id)
      emote('wave')
      toast.success(`已向 ${p.name} 打招呼，对方会在私信里看到`)
    } else toast.error(r.error ?? '发送失败')
  }

  const me = players.find((p) => p.id === userId)
  const online = players.filter((p) => p.online).length
  const selectedPlayer = players.find((p) => p.id === selected) ?? null
  const nearPlayer = players.find((p) => p.id === nearby)

  return (
    <>
    <div className='hall-root' inert={overview}>
      <div ref={host} className='hall-stage' {...handlers} />
      {status === 'loading' && <div className='hall-loading' role='status'><span className='hall-loading-dot' />正在布置校园…</div>}
      {status === 'error' && <div className='hall-loading' role='alert'>
        大厅暂时进不去
        <Button variant='outline' onClick={() => router.replace('/lobby')}>先看组队列表</Button>
      </div>}

      <HallTop onMap={() => status === 'ready' ? setOverview(true) : onHome(start)} zone={zone} online={online} total={players.length} onPublish={publishHere} onMe={() => setMeOpen(true)} onTeleport={teleport} />

      {status === 'ready' && me && !me.figure && (
        <button type='button' className='hall-tip' onClick={() => setMeOpen(true)}>你现在是小灰人，点这里装扮自己的形象 →</button>
      )}

      <div className='hall-emotes' role='group' aria-label='表情动作'>
        {EMOTES.map((e) => <button key={e.id} type='button' aria-label={e.label} onClick={() => emote(e.id)}>{e.icon}</button>)}
      </div>

      {nearPlayer && !selected && (
        <button type='button' className='hall-interact' onClick={() => { engine.current?.focus(nearPlayer.id); setSelected(nearPlayer.id) }}>
          <span>与 <b>{nearPlayer.name}</b> 互动</span>
        </button>
      )}
      <ZoneBanner zone={zone} onList={() => setListZone(zone)} onPublish={publishHere} />

      {stick ? (
        <div className='hall-stick' style={{ left: stick.x, top: stick.y }} aria-hidden='true'>
          <span style={{ transform: `translate(${stick.dx}px, ${stick.dy}px)` }} />
        </div>
      ) : null}

      <PlayerSheet player={selectedPlayer} zone={zone} onClose={() => setSelected(null)} onGreet={greet} onDressUp={() => setMeOpen(true)} />
      <ZoneInvitesSheet zone={listZone} onClose={() => setListZone(null)} onPublish={() => { const z = listZone; setListZone(null); if (z) publish.open(ALL_PLACES.find(p => p.id === z) ?? PLAZA) }} />
      <PublishSheet site={publish.site} onClose={publish.close} />
      <MeSheet open={meOpen} onClose={() => setMeOpen(false)} />
    </div>
    {overview && <CampusOverview site={current} onHome={() => onHome(current)}
      onReturn={() => setOverview(false)} onEnter={z => { teleport(z.id); setOverview(false) }} />}
    </>
  )
}
