'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'
import { IconArrowLeft, IconBallBasketball, IconPlayerPlay, IconUsers } from '@tabler/icons-react'

import { post } from '@/lib/auth'
import {
  SHOT_CENTER, SHOT_MS, WIN_SCORE, advanceCourt, cancelShot, canShoot, chargeShot, moveOnCourt, newCourt,
  releaseShot, timingWindow, type Match,
} from '@/lib/basketball'
import type { HallPlayer } from '@/lib/figure'
import type { HallEngine } from './hall-engine'
import './basketball.css'

type Decision = 'accept' | 'decline' | 'leave'
type ShotInput = 'press' | 'release' | 'cancel'
type Choice = 'menu' | 'practice' | 'opponents'
type Controls = { x: number; z: number }
const TICK_MS = 140
const motionKeys = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'])

type Props = {
  engine: RefObject<HallEngine | null>
  me: string
  players: HallPlayer[]
  match: Match | null
  action: (type: 'invite' | Decision, value: string) => Promise<void>
  onClose: () => void
}

export function BasketballInvitation({ match, me, name, action }: {
  match: Match; me: string; name: string; action: Props['action']
}) {
  const [busy, setBusy] = useState(false)
  const incoming = match.b === me
  async function respond(type: Decision) {
    setBusy(true)
    try { await action(type, match.id) }
    finally { setBusy(false) }
  }
  return <section className='basketball-invitation' aria-label='篮球邀请'>
    <div><strong>{incoming ? `${name} 邀你打 1v1` : `等待 ${name} 接受`}</strong><small>半场单挑 · 先得 {WIN_SCORE} 分</small></div>
    <div>
      {incoming && <button type='button' disabled={busy} onClick={() => void respond('accept')}>接受</button>}
      <button type='button' disabled={busy} onClick={() => void respond(incoming ? 'decline' : 'leave')}>{incoming ? '拒绝' : '取消'}</button>
    </div>
  </section>
}

export function BasketballCourt({ engine, me, players, match, action, onClose }: Props) {
  const [choice, setChoice] = useState<Choice>('menu')
  const [online, setOnline] = useState<Match | null>(null)
  const [practice, setPractice] = useState(() => newCourt(true))
  const [meter, setMeter] = useState<number | null>(null)
  const [stick, setStick] = useState<Controls>({ x: 0, z: 0 })
  const [network, setNetwork] = useState('')
  const [busy, setBusy] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const practiceRef = useRef(newCourt(true))
  const onlineRef = useRef<Match | null>(null)
  const heldAt = useRef<number | null>(null)
  const queue = useRef<ShotInput[]>([])
  const motion = useRef<Controls>({ x: 0, z: 0 })
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const shotPointer = useRef<number | null>(null)
  const sent = useRef<(() => void) | null>(null)
  const exitButton = useRef<HTMLButtonElement>(null)
  const shootButton = useRef<HTMLButtonElement>(null)
  const settings = useRef<{ solo: boolean; show: boolean; side: 0 | 1; opponent?: HallPlayer['figure'] }>({ solo: true, show: false, side: 0 })

  const onlineId = match && match.status !== 'pending' && match.reason !== 'declined' && match.reason !== 'expired' ? match.id : online?.id
  const duel = onlineId ? match?.id === onlineId && match.status === 'done' ? match : online?.id === onlineId ? online : match : null
  const active = Boolean(duel) || choice === 'practice'
  const rivalId = match && (match.a === me ? match.b : match.a)
  const rival = players.find(p => p.id === rivalId)
  const side = duel?.b === me ? 1 : 0
  const court = duel?.court ?? practice
  const canFire = active && (!duel || duel.ready) && canShoot(court, side) && !network

  useEffect(() => {
    exitButton.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    if (active) shootButton.current?.focus({ preventScroll: true })
  }, [active])

  useEffect(() => {
    settings.current = { solo: !duel, show: active, side, opponent: duel ? rival?.figure ?? null : undefined }
  }, [active, duel, side, rival?.figure])

  useEffect(() => {
    const hall = engine.current
    if (!hall) return
    let hudElapsed = 0
    hall.showBasketball(dt => {
      const current = settings.current
      const c = current.solo ? practiceRef.current : onlineRef.current?.court ?? practiceRef.current
      if (current.show && current.solo) {
        moveOnCourt(c, 0, motion.current, dt, true)
        advanceCourt(c, dt, true)
      }
      hudElapsed += dt
      if (hudElapsed >= 0.045) {
        hudElapsed = 0
        if (current.show && current.solo) setPractice({ ...c, scores: [...c.scores] })
        if (heldAt.current != null) {
          if (!canShoot(c, current.side)) {
            heldAt.current = null
            setMeter(null)
          } else setMeter(Math.min(1, (performance.now() - heldAt.current) / SHOT_MS))
        }
      }
      return { court: c, side: current.side, opponent: current.opponent }
    })
    return () => hall.hideBasketball()
  }, [engine])

  useEffect(() => {
    if (!onlineId || (match?.id === onlineId && match.status === 'done')) return
    let alive = true
    let inFlight = false
    const controller = new AbortController()
    async function tick() {
      if (!alive || inFlight || onlineRef.current?.status === 'done') return
      inFlight = true
      const input = queue.current.shift()
      try {
        const response = await fetch('/api/basketball', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'tick', id: onlineId, ...motion.current, input }),
          signal: controller.signal,
        })
        const data = await response.json() as { ok: boolean; match?: Match; error?: string }
        if (!alive) return
        if (!data.ok || !data.match) {
          setNetwork(data.error ?? '球局连接中断')
          if (response.status === 409 || response.status === 401 || response.status === 403) {
            alive = false
            queue.current = []
          }
          return
        }
        onlineRef.current = data.match
        setOnline(data.match)
        setNetwork('')
      } catch {
        if (alive) setNetwork('网络波动，正在重连…')
      } finally {
        inFlight = false
        if (queue.current.length && alive) void tick()
      }
    }
    sent.current = () => void tick()
    void tick()
    const timer = window.setInterval(() => void tick(), TICK_MS)
    return () => {
      alive = false
      controller.abort()
      sent.current = null
      window.clearInterval(timer)
      queue.current = []
    }
  }, [onlineId, match?.id, match?.status])

  function pressShot() {
    const current = settings.current
    const c = current.solo ? practiceRef.current : onlineRef.current?.court
    if (!canFire || !c || !canShoot(c, current.side) || heldAt.current != null) return
    heldAt.current = performance.now()
    setMeter(0)
    if (current.solo) {
      chargeShot(c, 0)
    } else {
      queue.current.push('press')
      sent.current?.()
    }
  }

  function endShot(cancel: boolean) {
    const start = heldAt.current
    if (start == null) return
    heldAt.current = null
    setMeter(null)
    if (settings.current.solo) {
      const c = practiceRef.current
      if (cancel) cancelShot(c, 0)
      else releaseShot(c, 0, performance.now() - start, true)
    } else {
      queue.current.push(cancel ? 'cancel' : 'release')
      sent.current?.()
    }
  }

  function clearMotion() {
    drag.current = null
    motion.current = { x: 0, z: 0 }
    setStick({ x: 0, z: 0 })
  }

  function startPractice() {
    clearMotion()
    endShot(true)
    const next = newCourt(true)
    practiceRef.current = next
    setPractice(next)
    setChoice('practice')
  }

  async function leave() {
    if (busy) return
    if (duel?.status === 'playing') {
      setBusy(true)
      try {
        const result = await post('/api/basketball', { type: 'leave', id: duel.id })
        if (!result.ok && result.error !== '球局已结束') {
          setNetwork(result.error ?? '退出失败，请重试')
          return
        }
      } finally { setBusy(false) }
    }
    onClose()
  }

  const handlersRef = useRef({ pressShot, endShot, clearMotion, leave })
  useEffect(() => {
    handlersRef.current = { pressShot, endShot, clearMotion, leave }
  })

  useEffect(() => {
    const keys = new Set<string>()
    const update = () => {
      const pressed = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
      const x = pressed('d', 'arrowright') - pressed('a', 'arrowleft')
      const z = pressed('s', 'arrowdown') - pressed('w', 'arrowup')
      motion.current = { x, z }
    }
    const keyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setLeaving(true)
        return
      }
      if (!settings.current.show || drag.current) return
      const key = e.key.toLowerCase()
      if (motionKeys.has(key)) {
        e.preventDefault()
        keys.add(key)
        update()
      } else if (e.code === 'Space' && !(e.target as HTMLElement)?.closest('button:not(.basketball-shoot)')) {
        e.preventDefault()
        if (!e.repeat) handlersRef.current.pressShot()
      }
    }
    const keyUp = (e: KeyboardEvent) => {
      if (motionKeys.has(e.key.toLowerCase())) {
        keys.delete(e.key.toLowerCase())
        if (!drag.current) update()
      } else if (e.code === 'Space') handlersRef.current.endShot(false)
    }
    const blur = () => {
      keys.clear()
      shotPointer.current = null
      handlersRef.current.clearMotion()
      handlersRef.current.endShot(true)
    }
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', blur)
    document.addEventListener('visibilitychange', blur)
    return () => {
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', blur)
    }
  }, [])

  const rivals = players.filter(p => p.online && p.id !== me)
  const windowSize = timingWindow(court, side, !duel)
  const myTurn = court.turn === side
  const feedback = network || (court.finished ? !duel ? '练习结束' : court.winner == null ? '平局' : court.winner === side ? '你赢了' : '对方获胜'
    : duel && !duel.ready ? '准备开球'
    : court.ball ? court.result === 'made' ? '进球！' : court.shot === 'green' ? '时机正好' : court.shot === 'early' ? '偏早' : '偏晚'
      : court.result === 'missed' ? '没进' : court.result === 'clock' ? '进攻超时，交换球权' : court.result === 'made' ? '进球，交换球权' : '')

  return <section className='basketball-screen' aria-label='校园篮球'>
    <header className='basketball-top'>
      <button ref={exitButton} type='button' onClick={() => duel?.status === 'playing' ? setLeaving(true) : onClose()}><IconArrowLeft aria-hidden='true' /> 返回大厅</button>
      <h2>{duel ? '半场 1v1' : choice === 'practice' ? '单人练投' : '校园篮球'}</h2>
      <span className='basketball-venue'>综合体育馆</span>
    </header>

    {match?.status === 'pending' && <BasketballInvitation match={match} me={me} name={rival?.name ?? '同学'} action={action} />}

    {active ? <>
      <div className='basketball-score' aria-label='记分牌'>
        <div><span>{duel ? '你' : '命中'}</span><strong>{duel ? court.scores[side] : court.makes}{!duel && <small> / {court.attempts}</small>}</strong></div>
        <div><span>{duel ? myTurn ? '你的球权' : '对方球权' : '剩余时间'}</span><strong>{Math.ceil(court.seconds)}<small> 秒</small></strong></div>
        {duel && <div><span>{rival?.name ?? '对手'}</span><strong>{court.scores[side === 0 ? 1 : 0]}</strong></div>}
      </div>
      {feedback && <p className='basketball-feedback' role='status'>{feedback}</p>}
      {court.finished ? <section className='basketball-card basketball-result'>
        <IconBallBasketball aria-hidden='true' />
        <h3>{feedback}</h3>
        <p>{duel ? `${court.scores[side]} 比 ${court.scores[side === 0 ? 1 : 0]}${duel.reason === 'offline' ? ' · 有玩家掉线' : duel.reason === 'left' ? ' · 有玩家离场' : ''}` : `投中 ${court.makes} 球，共出手 ${court.attempts} 次`}</p>
        <button type='button' onClick={duel ? onClose : startPractice}>{duel ? '返回大厅' : '再练一轮'}</button>
      </section> : <div className='basketball-controls'>
        <div className='basketball-hand' aria-label='方向摇杆，键盘可用方向键'
          onPointerDown={e => {
            if (drag.current || e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
          }}
          onPointerMove={e => {
            if (drag.current?.id !== e.pointerId) return
            const x = e.clientX - drag.current.x
            const z = e.clientY - drag.current.y
            const length = Math.max(34, Math.hypot(x, z))
            motion.current = { x: x / length, z: z / length }
            setStick(motion.current)
          }}
          onPointerUp={e => { if (drag.current?.id === e.pointerId) clearMotion() }}
          onPointerCancel={e => { if (drag.current?.id === e.pointerId) clearMotion() }}
          onLostPointerCapture={e => { if (drag.current?.id === e.pointerId) clearMotion() }}>
          <span style={{ transform: `translate(${stick.x * 23}px, ${stick.z * 23}px)` }} />
        </div>
        <div className='basketball-action'>
          <div className='basketball-meter' aria-hidden='true'>
            <span className='basketball-green' style={{ left: `${(SHOT_CENTER - windowSize) * 100}%`, width: `${windowSize * 200}%` }} />
            {meter != null && <span className='basketball-needle' style={{ left: `${meter * 100}%` }} />}
          </div>
          <button ref={shootButton} type='button' className='basketball-shoot' aria-label='按住投篮，绿区松手' aria-disabled={!canFire}
            onPointerDown={e => {
              if (!canFire || shotPointer.current != null || e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              shotPointer.current = e.pointerId
              pressShot()
            }}
            onPointerUp={e => {
              if (shotPointer.current !== e.pointerId) return
              shotPointer.current = null
              endShot(false)
            }}
            onPointerCancel={e => {
              if (shotPointer.current !== e.pointerId) return
              shotPointer.current = null
              endShot(true)
            }}
            onLostPointerCapture={e => {
              if (shotPointer.current !== e.pointerId) return
              shotPointer.current = null
              endShot(true)
            }}
            onKeyDown={e => { if (e.key === 'Enter' && !e.repeat) pressShot() }}
            onKeyUp={e => { if (e.key === 'Enter') endShot(false) }}>
            <IconBallBasketball aria-hidden='true' />{court.ball ? '球在空中' : myTurn ? '投篮' : '防守'}
          </button>
          <span className='basketball-hint'>{myTurn ? '按住，绿区松手' : '贴近持球人干扰出手'}</span>
        </div>
      </div>}
    </> : <section className='basketball-card'>
      {choice === 'opponents' ? <>
        <h3>邀请在线同学</h3>
        {rivals.length ? <div className='basketball-rivals'>{rivals.map(p => <button type='button' key={p.id} disabled={busy || match?.status === 'pending'} onClick={async () => {
          setBusy(true)
          try { await action('invite', p.id) }
          finally { setBusy(false) }
        }}><span>{p.name}</span><span>邀请</span></button>)}</div> : <p>现在没有其他在线同学，可以先练几球。</p>}
        <button type='button' onClick={() => setChoice('menu')}>返回玩法</button>
      </> : <>
        <h3>选个玩法</h3>
        <button type='button' onClick={startPractice}><IconPlayerPlay aria-hidden='true' /><span><b>单人练投</b><small>45 秒，看看能投中几球</small></span></button>
        <button type='button' onClick={() => setChoice('opponents')}><IconUsers aria-hidden='true' /><span><b>在线 1v1</b><small>邀请大厅同学，先得 {WIN_SCORE} 分</small></span></button>
      </>}
    </section>}
    {leaving && <div className='basketball-confirm' role='alertdialog' aria-modal='true' aria-labelledby='basketball-exit-title'>
      <section className='basketball-card'>
        <h3 id='basketball-exit-title'>返回组队大厅？</h3>
        <p>{duel?.status === 'playing' ? '对局进行中，提前退出会判负。' : '离开后本轮练习将结束。'}</p>
        <button type='button' disabled={busy} onClick={() => setLeaving(false)}>继续打球</button>
        <button type='button' disabled={busy} onClick={() => void leave()}>退出球场</button>
      </section>
    </div>}
  </section>
}
