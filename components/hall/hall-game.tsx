'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { post } from '@/lib/auth'
import type { Match as BasketballMatch, PlayStyle } from '@/lib/basketball'
import type { HallPlayer } from '@/lib/figure'
import type { GameView } from '@/lib/gomoku'
import { meetingPlace, meetingPlayers, places, type Place } from '@/lib/meeting-places'
import { useTeam } from '@/lib/store'
import { roomAt, type ZoneId } from '@/lib/hall-zones'
import type { Category } from '@/lib/team'
import { Button } from '@/registry/new-york-v4/ui/button'
import type { HallEngine } from './hall-engine'
import { AgentSheet, HallTop, MeSheet, PlayerSheet, PublishSheet, ZoneBanner, ZoneInvitesSheet, usePublish } from './hall-ui'
import { ClassicGuide } from './classic-guide'
import { HallMinimap } from './hall-minimap'
import { EmojiPicker } from './emoji-picker'
import { GameInviteCard, GomokuArena } from './gomoku-arena'
import { BasketballCourt, BasketballInvitation } from './basketball-court'
import { CourtSound } from './basketball-sound'

const SYNC_MS = 500
const IDLE_MS = 2000

type Snapshot = { special?: boolean; ok: boolean; me: string; version: number; players: HallPlayer[]; emotes: { id: string; emote: string; at: number }[]; now?: number; error?: string; game?: GameView | null; basketball?: BasketballMatch | null; remote?: Set<string> }
type Motion = Pick<Snapshot, 'me' | 'now' | 'game' | 'emotes'> & {
  motion: ([string] | [string, number, number, number])[]
}

function updateMotion(prev: Snapshot, delta: Motion): Snapshot {
  const positions = new Map(delta.motion.map(row => [row[0], row]))
  const remote = new Set<string>()
  const players = prev.players.map(p => {
    if (p.id === prev.me) return p
    const row = positions.get(p.id)
    if (!row) return p.online ? { ...p, online: false } : p
    if (row.length === 1) {
      remote.add(p.id)
      return p.online ? p : { ...p, online: true }
    }
    return { ...p, online: true, x: row[1], z: row[2], dir: row[3] }
  })
  return { ...prev, players, remote, now: delta.now, game: delta.game, emotes: delta.emotes }
}

// 单指摇杆：手指按下处就是摇杆中心，拖动方向即移动方向；轻点不拖动则视为点选角色
function useJoystick(engine: React.RefObject<HallEngine | null>, onTap: (x: number, y: number) => void) {
  const [stick, setStick] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null)
  const state = useRef<{ id: number; x: number; y: number; moved: boolean; at: number } | null>(null)
  const R = 56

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
    if (!s.moved && len < 10) return
    s.moved = true
    if (len > R) {
      dx = (dx / len) * R
      dy = (dy / len) * R
    }
    setStick({ x: s.x, y: s.y, dx, dy })
    engine.current?.setInput(dx / R, dy / R)
  }, [engine])
  const up = useCallback((e: React.PointerEvent) => {
    const s = state.current
    if (!s || s.id !== e.pointerId) return
    state.current = null
    setStick(null)
    engine.current?.setInput(0, 0)
    if (!s.moved && performance.now() - s.at < 400) onTap(e.clientX, e.clientY)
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
      if (document.querySelector('dialog.classic-guide[open],dialog.campus-map[open]')) return
      if ((e.target as HTMLElement)?.closest?.('input, textarea, [role="dialog"]')) return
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
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    return () => {
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
    }
  }, [engine])

  return { stick, handlers: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up } }
}

export function HallGame() {
  const router = useRouter()
  const { userId, sendMessage, invites, nameOf: teamName } = useTeam()
  const teleportRef = useRef<(id: ZoneId) => void>(() => {})
  const host = useRef<HTMLDivElement>(null)
  const engine = useRef<HallEngine | null>(null)
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [nearby, setNearby] = useState<string | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [zone, setZone] = useState<ZoneId | null>(null)
  const [listZone, setListZone] = useState<ZoneId | null>(null)
  const [meOpen, setMeOpen] = useState(false)
  const [agentOpen, setAgentOpen] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const publish = usePublish()
  const sync = useRef<() => void>(() => {})
  const rosterVersion = useRef<number | undefined>(undefined)
  // 两个账号可能共用同一版名单。换号后让下一次同步取回新身份和篮球权限。
  useEffect(() => { rosterVersion.current = undefined }, [userId])
  const playing = useRef(false)
  const pendingEmote = useRef<string | undefined>(undefined)
  const greeted = useRef(new Set<string>())
  const [game, setGame] = useState<GameView | null>(null)
  const [closedGame, setClosedGame] = useState<string | null>(null)
  const [basketball, setBasketball] = useState<BasketballMatch | null>(null)
  const [courtSound] = useState(() => new CourtSound())
  useEffect(() => () => courtSound.dispose(), [courtSound])
  const [courtOpen, setCourtOpen] = useState(false)
  const [closedBasketball, setClosedBasketball] = useState<string | null>(null)

  const [meeting, setMeeting] = useState<Place | null>(null)
  const players = useMemo(() => {
    if (!snapshot) return []
    return meeting ? meetingPlayers(snapshot.players, snapshot.me, meeting, invites) : snapshot.players
  }, [snapshot, meeting, invites])

  // 对局状态：大厅每次同步都会带上；本地落子的结果可能比正在路上的同步更新，所以取步数更多的那份
  const receiveGame = useCallback((s?: GameView | null) => {
    setGame((prev) => {
      if (!s) return prev && prev.status === 'done' ? prev : null
      if (!prev || prev.id !== s.id) return s
      return s.moves > prev.moves || (s.moves === prev.moves && s.updated >= prev.updated) ? s : prev
    })
  }, [])
  const shownEnd = useRef(new Set<string>())
  useEffect(() => {
    if (!game || shownEnd.current.has(game.id)) return
    const msg = { declined: '对方拒绝了这次对弈', cancelled: '对弈邀请已取消', expired: '对弈邀请已过期' }[game.status as string]
    if (msg) {
      shownEnd.current.add(game.id)
      if (game.status !== 'cancelled' || game.b === userId) toast.info(msg)
    }
  }, [game, userId])
  const arenaOpen = !!game && (game.status === 'playing' || game.status === 'done') && closedGame !== game.id
  // 换号时，旧账号的邀请或对局可能比新账号的大厅快照晚到。
  const courtMatch = basketball && basketball.id !== closedBasketball &&
    (basketball.a === userId || basketball.b === userId) ? basketball : null
  const courtHasMatch = courtMatch?.status === 'playing' || (courtMatch?.status === 'done' && courtMatch.reason !== 'expired' && courtMatch.reason !== 'declined')
  const playingBasketball = status === 'ready' && !arenaOpen && (courtOpen || courtHasMatch)
  useEffect(() => { playing.current = game?.status === 'playing' || game?.status === 'pending' }, [game])
  useEffect(() => { engine.current?.setPaused(arenaOpen) }, [arenaOpen])
  const nameOf = useCallback((id: string) => snapshot?.players.find((p) => p.id === id)?.name ?? teamName(id), [snapshot, teamName])

  async function gameAct(body: Record<string, unknown>) {
    const r = await post('/api/game', body)
    if (r.ok && r.game) setGame(r.game as GameView)
    else if (!r.ok) toast.error(r.error ?? '操作失败')
  }

  async function basketballAct(type: 'invite' | 'accept' | 'decline' | 'leave', value: string, style?: PlayStyle, boost?: boolean) {
    // 接受邀请时球场尚未挂载，在本次点击中解锁手机音频。
    if (type === 'accept') courtSound.unlock()
    const r = await post('/api/basketball', type === 'invite' ? { type, to: value, style, boost } : { type, id: value, style, boost })
    if (r.ok && r.match) setBasketball(r.match as BasketballMatch)
    else if (!r.ok) toast.error(r.error ?? '篮球邀请暂时无法处理')
  }

  function challenge(p: HallPlayer) {
    if (!p.online) return toast.info(`${p.name} 现在不在大厅，等 ta 上线再来 PK`)
    setSelected(null)
    void gameAct({ type: 'invite', to: p.id })
  }

  useEffect(() => {
    if (!snapshot) return
    const skew = snapshot.now ? Date.now() - snapshot.now : 0
    const pose = engine.current?.myPose() ?? players.find(p => p.id === snapshot.me)
    let visible = players
    if (pose && !meeting) {
      const room = roomAt(pose.x, pose.z)
      const distance = (p: HallPlayer) => (p.x - pose.x) ** 2 + (p.z - pose.z) ** 2
      const nearby = players.filter(p => p.id !== snapshot.me && !snapshot.remote?.has(p.id) && roomAt(p.x, p.z) === room)
        .sort((a, b) => Number(b.online) - Number(a.online) || distance(a) - distance(b)).slice(0, 15)
      visible = [...players.filter(p => p.id === snapshot.me), ...nearby]
    }
    engine.current?.setPlayers(visible, snapshot.me, snapshot.emotes.map(e => ({ ...e, at: e.at + skew, key: e.at })), !!meeting)
  }, [players, snapshot, meeting])

  const exitMeeting = useCallback(() => {
    if (location.hash.startsWith('#meet-')) history.replaceState(history.state, '', location.pathname + location.search)
    setMeeting(null)
    setSelected(null)
    setListZone(null)
  }, [])

  // 每个导览点有自己的页面地址。使用浏览器返回时恢复大厅，不重建 3D 场景。
  useEffect(() => {
    if (status !== 'ready') return
    function navigate() {
      const next = places.find(p => location.hash === '#meet-' + p.scenes[0][0]) ?? null
      setMeeting(next)
      setListZone(null)
      setSelected(null)
      if (next?.room) engine.current?.teleportToRoom(next.room)
      else engine.current?.teleport(next?.zone ?? 'plaza')
      setTimeout(() => sync.current(), 50)
    }
    if (location.hash.startsWith('#meet-')) navigate()
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [status])

  function enterMeeting(place: Place) {
    const hash = '#meet-' + place.scenes[0][0]
    if (location.hash !== hash) location.hash = hash
    else if (place.room) engine.current?.teleportToRoom(place.room)
    else engine.current?.teleport(place.zone)
  }

  // 创建场景：three.js 只在浏览器里按需加载，不影响其他页面的体积
  useEffect(() => {
    let alive = true
    let eng: HallEngine | null = null
    ;(async () => {
      try {
        const { HallEngine } = await import('./hall-engine')
        if (!alive || !host.current) return
        const scene = places.find(p => location.hash === '#meet-' + p.scenes[0][0])?.scenes[0][0]
        const s = await post('/api/hall', { type: 'enter', scene }) as unknown as Snapshot
        if (!alive || !host.current) return
        if (!s.ok) throw new Error(s.error)
        eng = new HallEngine(host.current, {
          onSelect: (id) => setSelected(id),
          onNearby: (id) => setNearby(id),
          onZone: (id) => setZone(id),
          onTeleport: (id) => teleportRef.current(id),
          onAgent: () => setAgentOpen(true),
          onDoor: () => { exitMeeting(); setTimeout(() => sync.current(), 50) },
        })
        engine.current = eng
        rosterVersion.current = s.version
        receiveGame(s.game)
        setBasketball(s.basketball ?? null)
        setSnapshot(s)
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
  }, [exitMeeting, receiveGame])

  // 每半秒检测移动，静止时只发低频心跳。传送、表情和对局不等空闲周期。
  useEffect(() => {
    if (status !== 'ready') return
    let busy = false
    let active = true
    let last: ReturnType<HallEngine['myPose']> = null
    let lastSent = 0
    const tick = async (force = false) => {
      const pose = engine.current?.myPose()
      if (!active || !pose || busy || document.visibilityState !== 'visible') return
      const still = last && last.x === pose.x && last.z === pose.z && last.dir === pose.dir
      if (!force && still && !playing.current && !pendingEmote.current && performance.now() - lastSent < IDLE_MS) return
      busy = true
      lastSent = performance.now()
      const emote = pendingEmote.current
      pendingEmote.current = undefined
      const r = await post('/api/hall', { type: 'move', ...pose, emote, version: rosterVersion.current })
      busy = false
      if (!active || !r.ok) return
      last = pose
      receiveGame(r.game as GameView | null)
      setBasketball((r.basketball as BasketballMatch | null) ?? null)
      if (Array.isArray(r.motion)) {
        const delta = r as unknown as Motion
        setSnapshot(prev => prev && prev.me === delta.me ? updateMotion(prev, delta) : prev)
      } else {
        const full = r as unknown as Snapshot
        rosterVersion.current = full.version
        setSnapshot(full)
      }
    }
    const refresh = () => void tick(true)
    sync.current = refresh
    document.addEventListener('visibilitychange', refresh)
    const t = setInterval(() => void tick(), SYNC_MS)
    // 离开页面时告诉服务端下线；关闭标签页的情况由服务端 12 秒无心跳自动判定离线
    return () => {
      active = false
      document.removeEventListener('visibilitychange', refresh)
      clearInterval(t)
      void post('/api/hall', { type: 'leave' })
    }
  }, [status, receiveGame])

  const onTap = useCallback((x: number, y: number) => {
    if (engine.current?.pickAgent(x, y)) {
      setAgentOpen(true)
      return
    }
    const id = engine.current?.pick(x, y)
    if (id) {
      engine.current?.focus(id)
      setSelected(id)
    }
  }, [])
  const { stick, handlers } = useJoystick(engine, onTap)

  // 传送后立刻上报一次位置，别人马上就能看到你出现在新地方
  const teleport = useCallback((id: ZoneId) => {
    exitMeeting()
    engine.current?.teleport(id)
    setTimeout(() => sync.current(), 50)
  }, [exitMeeting])
  useEffect(() => { teleportRef.current = teleport }, [teleport])
  const publishHere = () => publish.open(meeting?.zone ?? (zone && zone !== 'plaza' ? zone : '其他搭子'))

  function emote(id: string) {
    engine.current?.emote(id)
    pendingEmote.current = id
    sync.current()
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
    <div className='hall-root' data-meeting={meeting?.title}>
      <div ref={host} className='hall-stage' {...handlers} />
      {status === 'loading' && <div className='hall-loading' role='status'><span className='hall-loading-dot' />正在布置校园…</div>}
      {status === 'error' && <div className='hall-loading' role='alert'>
        大厅暂时进不去
        <Button variant='outline' onClick={() => router.replace('/lobby')}>先看组队列表</Button>
      </div>}

      {!playingBasketball && <>
      <HallTop meeting={meeting} zone={meeting ? null : zone} online={online} total={players.length} onPublish={publishHere} onMe={() => setMeOpen(true)} onTeleport={teleport} guideReady={status === 'ready'} onGuide={() => setGuideOpen(true)}
        minimap={status === 'ready' && !arenaOpen && !meeting ? <HallMinimap engine={engine} onTeleport={teleport} /> : null}
        onBasketball={status === 'ready' && !arenaOpen && (meeting?.zone === '运动搭子' || zone === '运动搭子') ? () => setCourtOpen(true) : undefined} />

      {status === 'ready' && !meeting && me && !me.figure && (
        <button type='button' className='hall-tip' onClick={() => setMeOpen(true)}>你现在是小灰人，点这里装扮自己的形象 →</button>
      )}

      {!arenaOpen && <EmojiPicker onPick={emote} />}

      {game?.status === 'pending' && <GameInviteCard game={game} me={userId} nameOf={nameOf} onAct={gameAct} />}
      {!arenaOpen && courtMatch?.status === 'pending' && <BasketballInvitation key={courtMatch.id} special={snapshot?.me === userId && !!snapshot.special} match={courtMatch} me={userId}
        name={nameOf(courtMatch.a === userId ? courtMatch.b : courtMatch.a)} action={basketballAct} />}
      {arenaOpen && game && <GomokuArena game={game} me={userId} players={players} nameOf={nameOf} onAct={gameAct}
        onClose={() => { setClosedGame(game.id); setGame(null) }} />}

      {nearPlayer && !meeting && !selected ? (
        <button type='button' className='hall-interact' onClick={() => { engine.current?.focus(nearPlayer.id); setSelected(nearPlayer.id) }}>
          <span>与 <b>{nearPlayer.name}</b> 互动</span>
        </button>
      ) : <ZoneBanner meeting={meeting} zone={meeting?.zone ?? zone} onList={() => setListZone(meeting?.zone ?? zone)} onPublish={publishHere} />}

      {stick ? (
        <div className='hall-stick' style={{ left: stick.x, top: stick.y }} aria-hidden='true'>
          <span style={{ transform: `translate(${stick.dx}px, ${stick.dy}px)` }} />
        </div>
      ) : status === 'ready' && !meeting && zone === 'plaza' && (
        <div className='hall-stick-hint' aria-hidden='true'><span /><p>按住屏幕拖动来走动 · 点上方场所直接传送</p></div>
      )}

      <PlayerSheet meeting={meeting} player={selectedPlayer} zone={meeting?.zone ?? zone} onClose={() => setSelected(null)} onGreet={greet} onChallenge={challenge} onDressUp={() => setMeOpen(true)} />
      <ZoneInvitesSheet meeting={meeting} zone={listZone} onClose={() => setListZone(null)} onPublish={() => { const z = listZone; setListZone(null); if (z && z !== 'plaza') publish.open(z as Category) }} />
      <PublishSheet category={publish.category} defaultWhere={meeting?.title} onClose={publish.close}
        onPublished={where => {
          publish.close()
          const place = meetingPlace(where)
          if (place) enterMeeting(place)
          else exitMeeting()
        }} />
      <MeSheet open={meOpen} onClose={() => setMeOpen(false)} />
      <AgentSheet open={agentOpen} onClose={() => setAgentOpen(false)} />
      {guideOpen && <ClassicGuide onClose={() => setGuideOpen(false)}
        onMatch={enterMeeting} />}
      </>}
      {playingBasketball && <BasketballCourt key={userId} special={snapshot?.me === userId && !!snapshot.special} engine={engine} me={userId} courtSound={courtSound}
        players={snapshot?.players ?? players} match={courtMatch} action={basketballAct} onClose={() => {
          setClosedBasketball(courtMatch?.id ?? null)
          setCourtOpen(false)
        }} />}
    </div>
  )
}
