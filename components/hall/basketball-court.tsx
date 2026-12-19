'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'
import {
  IconArrowLeft, IconBallBasketball, IconBolt, IconChevronRight, IconClockHour4, IconHandStop,
  IconInfinity, IconPlayerPause, IconRobot, IconTarget, IconUsers, IconVolume, IconVolumeOff,
} from '@tabler/icons-react'
import { post } from '@/lib/auth'
import {
  HOOP, SHOT_CENTER, SHOT_MS, SPOTS, WIN_SCORE, canBlock, canDash, canShoot, shotValue, spotIndex, timingWindow,
  type Match,
} from '@/lib/basketball'
import type { HallPlayer } from '@/lib/figure'
import { CourtSession, snapshot, type Training } from './basketball-session'
import type { HallEngine } from './hall-engine'
import './basketball.css'

type Decision = 'accept' | 'decline' | 'leave'
type Choice = 'menu' | 'opponents' | 'difficulty' | Training
const motionKeys = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'])
const titles = { timed: '单人练投', free: '自由训练', spots: '五点挑战', rookie: '新秀陪练', pro: '精英陪练' }
const isTraining = (c: Choice): c is Training => c in titles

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
  const [session] = useState(() => new CourtSession())
  const [choice, setChoice] = useState<Choice>('menu')
  const [online, setOnline] = useState<Match | null>(null)
  const [practice, setPractice] = useState(() => snapshot(session.court))
  const [network, setNetwork] = useState('')
  const [busy, setBusy] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [sound, setSound] = useState(true)
  const stick = useRef<HTMLSpanElement>(null)
  const needle = useRef<HTMLSpanElement>(null)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const shotPointer = useRef<number | null>(null)
  const pressY = useRef(0)
  const exitButton = useRef<HTMLButtonElement>(null)
  const shootButton = useRef<HTMLButtonElement>(null)
  const settings = useRef<{ live: boolean; active: boolean; paused: boolean; opponent?: HallPlayer['figure'] }>({
    live: false, active: false, paused: false,
  })

  const valid = match && match.status !== 'pending' && match.reason !== 'declined' && match.reason !== 'expired' ? match : null
  const duel = valid?.status === 'done' || (valid && valid.id !== online?.id) ? valid : online
  const active = !!duel || isTraining(choice)
  const rivalId = match && (match.a === me ? match.b : match.a)
  const rival = players.find(p => p.id === rivalId)
  const side = duel?.b === me ? 1 : 0
  const court = duel?.court ?? practice
  const versus = court.mode === 'duel'
  const myTurn = court.turn === side
  const ready = (!duel || duel.ready) && !network && !leaving
  const canAct = ready && (myTurn ? canShoot(court, side) : canBlock(court, side))
  const rivalFigure = duel ? rival?.figure ?? null : versus ? null : undefined
  const connectedId = valid?.status === 'playing' ? valid.id : undefined
  const initial = useRef(valid)

  useEffect(() => {
    initial.current = valid
    settings.current = { live: !!duel, active, paused: leaving || court.finished, opponent: rivalFigure }
  }, [valid, duel, active, leaving, court.finished, rivalFigure])

  useEffect(() => {
    if (connectedId && initial.current) return session.connect(initial.current, me, setOnline, setNetwork)
  }, [connectedId, me, session])

  useEffect(() => {
    if (leaving) return
    const button = active ? shootButton.current : exitButton.current
    button?.focus({ preventScroll: true })
  }, [active, leaving])

  useEffect(() => {
    const hall = engine.current
    if (!hall) return
    let lastHud = ''
    hall.showBasketball((dt, yaw) => {
      const cfg = settings.current
      if (cfg.active && !cfg.paused && !document.hidden) session.step(dt, yaw)
      const c = session.court, p = c.players[0]
      // Pointer feedback is painted once per animation frame without rerendering React.
      if (needle.current) {
        const held = session.began
        const progress = held == null ? 0 : Math.min(1, (performance.now() - held) / SHOT_MS)
        needle.current.style.transform = `translate3d(${progress * 97.8}%,0,0)`
      }
      if (cfg.active && !cfg.live) {
        const nextHud = [
          c.mode, c.turn, c.attempts, c.makes, c.result, c.shot, c.finished, !!c.ball, Math.ceil(c.seconds),
          Math.ceil(p.cooldown * 10), Math.ceil(p.dashCooldown * 10), !!p.dashLeft, p.charging,
          Math.round(timingWindow(c, 0, c.mode !== 'duel') * 100), shotValue(p),
          Math.round(Math.hypot(p.x, p.z - HOOP.z) * 10),
        ].join('/')
        if (lastHud !== nextHud) {
          lastHud = nextHud
          setPractice(snapshot(c))
        }
      }
      return { court: c, side: session.side, opponent: cfg.opponent, preview: !cfg.active, sound: session.sound }
    })
    return () => {
      hall.hideBasketball()
      session.sound.dispose()
    }
  }, [engine, session])

  function clearMotion() {
    drag.current = null
    session.steer(0, 0)
    if (stick.current) stick.current.style.transform = ''
  }

  function resetInput() {
    clearMotion()
    shotPointer.current = null
    session.end(true)
  }

  function start(mode: Training) {
    resetInput()
    session.sound.unlock()
    session.start(mode)
    setPractice(snapshot(session.court))
    setChoice(mode)
    setLeaving(false)
  }

  async function leave() {
    if (busy) return
    if (duel?.status === 'playing') {
      setBusy(true)
      try {
        const result = await post('/api/basketball', { type: 'leave', id: duel.id })
        if (!result.ok && result.error !== '球局已结束') {
          setNetwork(result.error ?? '退出失败，请重试')
          setLeaving(false)
          return
        }
      } finally { setBusy(false) }
    }
    onClose()
  }

  function requestExit() {
    resetInput()
    if (duel?.status === 'playing') setLeaving(true)
    else onClose()
  }

  useEffect(() => {
    const keys = new Set<string>()
    const update = () => {
      const axis = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
      session.steer(axis('d', 'arrowright') - axis('a', 'arrowleft'), axis('s', 'arrowdown') - axis('w', 'arrowup'))
    }
    const keyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLeaving(v => !v)
        return
      }
      if (!settings.current.active || settings.current.paused) return
      const key = e.key.toLowerCase()
      if (motionKeys.has(key) && !drag.current) {
        e.preventDefault()
        keys.add(key)
        update()
      } else if (e.code === 'Space' && !(e.target as HTMLElement)?.closest('button:not(.basketball-shoot)')) {
        e.preventDefault()
        if (!e.repeat) session.begin()
      } else if (key === 'shift' && !e.repeat) session.dash()
    }
    const keyUp = (e: KeyboardEvent) => {
      if (motionKeys.has(e.key.toLowerCase())) {
        keys.delete(e.key.toLowerCase())
        if (!drag.current) update()
      } else if (e.code === 'Space') session.end(false)
    }
    const blur = () => {
      keys.clear()
      drag.current = null
      shotPointer.current = null
      session.steer(0, 0)
      if (stick.current) stick.current.style.transform = ''
      session.end(true)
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
  }, [session])

  const rivals = players.filter(p => p.online && p.id !== me)
  const windowSize = timingWindow(court, side, !versus)
  const player = court.players[side]
  const opponentName = duel ? rival?.name ?? '对手' : choice === 'rookie' ? '新秀' : '精英'
  const outcome = !versus ? '训练完成' : court.winner == null ? '平局' : court.winner === side ? '你赢了' : '对方获胜'
  const feedback = network || (duel && !duel.ready ? '准备开球' : player.charging ? '' :
    court.result === 'blocked' ? court.ball && myTurn ? '被封盖' : '封盖成功' :
    court.ball ? court.result === 'made' ? `命中  +${court.points}` :
      court.shot === 'green' ? '完美出手' : court.shot === 'early' ? '出手偏早' : '出手偏晚' :
      court.result === 'clock' ? '进攻超时' : court.result === 'missed' ? '未命中' : '')
  const title = duel ? '在线 1v1' : isTraining(choice) ? titles[choice] : '黎安篮球场'
  const fixed = court.mode === 'spots'
  const attempts = court.attempts - (court.ball && !court.ball.made ? 1 : 0)
  const accuracy = attempts ? Math.round(court.makes * 100 / attempts) + '%' : '—'
  const time = Math.ceil(court.seconds)
  const cooldown = Math.ceil(player.cooldown * 10) / 10
  const hint = myTurn ? player.charging && versus ? '绿区松手 · 上滑假投' : '按住投篮，绿区松手' : '贴近对手，预判起跳'
  function release(id: number, cancel: boolean) {
    if (shotPointer.current !== id) return
    shotPointer.current = null
    session.end(cancel)
  }

  return <section className='basketball-screen' aria-label='校园篮球' data-active={active} onContextMenu={e => e.preventDefault()}>
    <header className='basketball-top'>
      <button ref={exitButton} type='button' aria-label='返回大厅' onClick={requestExit}><IconArrowLeft />大厅</button>
      <h2>{title}</h2>
      <div className='basketball-tools'>
        {active && !duel && !court.finished && <button type='button' aria-label='暂停' onClick={() => {
          resetInput()
          setLeaving(true)
        }}><IconPlayerPause /></button>}
        <button type='button' aria-label={sound ? '关闭音效' : '打开音效'} onClick={() => {
          session.sound.setEnabled(!sound)
          if (!sound) session.sound.unlock()
          setSound(!sound)
        }}>{sound ? <IconVolume /> : <IconVolumeOff />}</button>
      </div>
    </header>

    {match?.status === 'pending' && <BasketballInvitation match={match} me={me} name={rival?.name ?? '同学'} action={action} />}

    {active ? <>
      <div className='basketball-score' aria-label='记分牌'>
        <div><span>{versus ? '你' : '命中 / 出手'}</span><strong>{versus ? court.scores[side] : court.makes}{!versus && <small> / {court.attempts}</small>}</strong></div>
        <div data-urgent={(versus || court.mode === 'timed') && time <= 3}>
          <span>{versus ? myTurn ? '你的球权' : '对方球权' : fixed ? '投篮点' : court.mode === 'free' ? '命中率' : '剩余时间'}</span>
          <strong>{fixed ? `${spotIndex(court) + 1} / ${SPOTS.length}` : court.mode === 'free' ? accuracy : `00:${String(time).padStart(2, '0')}`}</strong>
        </div>
        <div><span>{versus ? opponentName : '连中'}</span><strong>{versus ? court.scores[side === 0 ? 1 : 0] : court.streak}</strong></div>
      </div>
      {!!feedback && !court.finished && <p className='basketball-feedback' role='status' data-good={court.result === 'made' || court.shot === 'green'}>{feedback}</p>}
      {court.finished ? <section className='basketball-card basketball-result'>
        <IconBallBasketball aria-hidden='true' />
        <h3>{outcome}</h3>
        <p>{versus ? `${court.scores[side]} 比 ${court.scores[side === 0 ? 1 : 0]}${duel?.reason === 'offline' ? ' · 有玩家掉线' : duel?.reason === 'left' ? ' · 有玩家离场' : ''}`
          : `投中 ${court.makes} / ${court.attempts} 球 · 命中率 ${accuracy} · 最高连中 ${court.bestStreak}`}</p>
        <button type='button' onClick={duel ? onClose : () => isTraining(choice) && start(choice)}>{duel ? '返回大厅' : '再练一轮'}</button>
        {!duel && <button type='button' onClick={() => setChoice('menu')}>切换玩法</button>}
      </section> : <div className='basketball-controls'>
        {fixed ? <div className='basketball-spots'><b>第 {spotIndex(court) + 1} 点</b>
          <div>{SPOTS.map((s, i) => <i key={s.x} data-reached={i <= spotIndex(court)} />)}</div>每点 2 球</div>
          : <div className='basketball-hand' aria-label='方向摇杆，键盘可用方向键'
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
              session.steer(x / length, z / length)
              if (stick.current) stick.current.style.transform = `translate3d(${x * 27 / length}px,${z * 27 / length}px,0)`
            }}
            onPointerUp={e => { if (drag.current?.id === e.pointerId) clearMotion() }}
            onPointerCancel={e => { if (drag.current?.id === e.pointerId) clearMotion() }}
            onLostPointerCapture={e => { if (drag.current?.id === e.pointerId) clearMotion() }}>
            <span ref={stick} />
          </div>}
        <div className='basketball-action'>
          {myTurn && !fixed && <button className='basketball-dash' type='button' aria-label='突破' disabled={!ready || !canDash(court, side)}
            onClick={() => session.dash()}><IconBolt />{player.dashCooldown > 0 ? player.dashCooldown.toFixed(1) : '突破'}</button>}
          <button ref={shootButton} type='button' className='basketball-shoot' aria-label={myTurn ? '按住投篮，绿区松手' : '起跳封盖'}
            data-defense={!myTurn} aria-disabled={!canAct}
            onPointerDown={e => {
              if (!canAct || shotPointer.current != null || e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              shotPointer.current = e.pointerId
              pressY.current = e.clientY
              session.begin()
            }}
            onPointerMove={e => {
              if (versus && myTurn && pressY.current - e.clientY > 52) release(e.pointerId, true)
            }}
            onPointerUp={e => release(e.pointerId, false)}
            onPointerCancel={e => release(e.pointerId, true)}
            onLostPointerCapture={e => release(e.pointerId, true)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.repeat && canAct) session.begin() }}
            onKeyUp={e => { if (e.key === 'Enter') session.end(false) }}>
            {myTurn ? <IconBallBasketball /> : <IconHandStop />}
            {court.ball ? '出手中' : myTurn ? '投篮' : cooldown ? cooldown.toFixed(1) : '封盖'}
          </button>
        </div>
        <div className='basketball-aim' hidden={!!court.ball}>
          {myTurn && <div className='basketball-meter' aria-hidden='true'>
            <span className='basketball-green' style={{ left: `${(SHOT_CENTER - windowSize) * 100}%`, width: `${windowSize * 200}%` }} />
            <span ref={needle} className='basketball-needle' />
          </div>}
          <span className='basketball-hint'>{myTurn && versus && <b>{shotValue(player)} 分区</b>}{hint}</span>
        </div>
      </div>}
    </> : <section className='basketball-card' data-menu={choice === 'menu'}>
      {choice === 'opponents' ? <>
        <h3>邀请在线同学</h3>
        <p>先得 {WIN_SCORE} 分获胜，弧线外 2 分，线内 1 分。每回合 12 秒。</p>
        {rivals.length ? <div className='basketball-rivals'>{rivals.map(p => <button type='button' key={p.id} disabled={busy || match?.status === 'pending'} onClick={async () => {
          setBusy(true)
          session.sound.unlock()
          try { await action('invite', p.id) }
          finally { setBusy(false) }
        }}><span>{p.name}</span><span>邀请</span></button>)}</div> : <p>暂时没有其他同学在线，可以先和电脑打一场。</p>}
        <button type='button' onClick={() => setChoice('menu')}>返回玩法</button>
      </> : choice === 'difficulty' ? <>
        <h3>选择陪练难度</h3>
        <p>12 秒轮换球权，弧线外 2 分，线内 1 分。先得 {WIN_SCORE} 分获胜。</p>
        <button type='button' onClick={() => start('rookie')}><IconRobot /><span>新秀<small>熟悉运球、变向和封盖时机</small></span></button>
        <button type='button' onClick={() => start('pro')}><IconBolt /><span>精英<small>贴身紧逼，利用突破拉开距离</small></span></button>
        <button type='button' onClick={() => setChoice('menu')}>返回玩法</button>
      </> : <>
        <div className='basketball-heading'><h3>选择玩法</h3><span>半场 · 01</span></div>
        <button type='button' className='basketball-feature' onClick={() => setChoice('opponents')}><IconUsers />
          <span>在线 1v1<small>邀请同学，先得 {WIN_SCORE} 分获胜</small></span><IconChevronRight /></button>
        <button type='button' onClick={() => setChoice('difficulty')}><IconRobot /><span>人机单挑<small>新秀 / 精英</small></span></button>
        <button type='button' onClick={() => start('timed')}><IconClockHour4 /><span>单人练投<small>45 秒冲刺</small></span></button>
        <button type='button' onClick={() => start('spots')}><IconTarget /><span>五点挑战<small>5 个位置投 10 球</small></span></button>
        <button type='button' onClick={() => start('free')}><IconInfinity /><span>自由训练<small>不限时，练手感</small></span></button>
      </>}
    </section>}
    {leaving && <div className='basketball-confirm' role='alertdialog' aria-modal='true' aria-labelledby='basketball-exit-title'>
      <section className='basketball-card'>
        <h3 id='basketball-exit-title'>{duel ? '返回组队大厅？' : '已暂停'}</h3>
        <p>{duel?.status === 'playing' ? '对局进行中，提前退出会判负。' : versus ? '上滑投篮键做假动作，利用突破拉开空间。' : `投中 ${court.makes} 球 · 命中率 ${accuracy} · 最高连中 ${court.bestStreak}`}</p>
        <button type='button' disabled={busy} onClick={() => setLeaving(false)}>继续打球</button>
        {!duel && <button type='button' onClick={() => { setChoice('menu'); setLeaving(false) }}>切换玩法</button>}
        <button type='button' disabled={busy} onClick={() => void leave()}>退出球场</button>
      </section>
    </div>}
  </section>
}
