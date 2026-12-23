'use client'

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import {
  IconArrowLeft, IconBallBasketball, IconBolt, IconCheck, IconChevronRight, IconClockHour4, IconHandStop,
  IconHandGrab, IconInfinity, IconPlayerPause, IconRobot, IconShieldBolt, IconTarget, IconTrophy, IconUsers, IconVolume, IconVolumeOff,
} from '@tabler/icons-react'
import { post } from '@/lib/auth'
import {
  canQueueShot, canTaunt, celebrations, shotCenter, shotTime, SPOTS, WIN_SCORE, canBlock, canIntercept, canShoot, defenseSkill, finishFor, isYoungRival, shotValue, spotIndex, timingWindow,
  type DriveMove, type Finish, type Match, type PlayStyle,
} from '@/lib/basketball'
import type { HallPlayer } from '@/lib/figure'
import { acceptsMove, CourtSession, snapshot, type Training } from './basketball-session'
import { BasketballRanking } from './basketball-ranking'
import { ROSTER, rememberStyle, savedStyle } from './basketball-roster'
import type { CourtSound } from './basketball-sound'
import type { HallEngine } from './hall-engine'
import './basketball.css'

type Decision = 'accept' | 'decline' | 'leave'
type Choice = 'ranking' | 'menu' | 'opponents' | 'difficulty' | 'roster' | Training
const styles = Object.keys(ROSTER) as PlayStyle[]
const skills = [
  { move: 'cross', key: 'j', name: '变向', path: 'M4 19 18 5m-6 0h6v6M4 5l4 4m6 6 4 4' },
  { move: 'between', key: 'k', name: '胯下', path: 'M3 6l9 13 9-13m-6 0h6v6M12 5v6' },
  { move: 'behind', key: 'l', name: '背后', path: 'M4 6v6a8 7 0 0 0 16 0V5m-5 5 5-5 3 5' },
] as const
const moveNames = { dash: '突破', cross: '变向', between: '胯下', behind: '背后' }
const finishes = {
  scoop: { action: '上篮', name: '低手上篮' },
  floater: { action: '上篮', name: '高抛上篮' },
  clutch: { action: '拉杆', name: '换手拉杆' },
  reverse: { action: '拉杆', name: '反手拉杆' },
  power: { action: '扣篮', name: '双手重扣' },
  tomahawk: { action: '扣篮', name: '单手劈扣' },
  reach: { action: '上篮', name: '长臂上篮' },
} satisfies Record<Finish, { action: string; name: string }>

function Jersey({ style }: { style: PlayStyle }) {
  const { color, trim, number } = ROSTER[style]
  return <svg className='basketball-jersey' viewBox='0 0 48 52' aria-hidden='true'>
    <path d='M16 3 8 6q1 11-5 15l3 27q18 4 36 0l3-27q-6-4-5-15l-8-3a8 8 0 0 1-16 0Z' fill={color} stroke='#ffffff82' strokeWidth='1'/>
    <path d='M12 5Q12 18 6 22M36 5q0 13 6 17M6 43q18 4 36 0M14 4q10 20 20 0' fill='none' stroke={trim} strokeWidth='2'/>
    <text x='24' y='36' textAnchor='middle' fill={trim} fontSize='20' fontWeight='950' fontFamily='Arial,sans-serif'>{number}</text>
  </svg>
}
const motionKeys = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'])
const titles = { timed: '单人练投', free: '自由训练', spots: '五点挑战', rookie: '新秀陪练', pro: '精英陪练' }
const isTraining = (c: Choice): c is Training => c in titles

type Props = {
  special: boolean
  engine: RefObject<HallEngine | null>
  courtSound: CourtSound
  me: string
  players: HallPlayer[]
  match: Match | null
  action: (type: 'invite' | Decision, value: string, style?: PlayStyle, boost?: boolean) => Promise<void>
  onClose: () => void
}

function BoostButton({ on, toggle, busy }: { on: boolean; toggle: () => void; busy: boolean }) {
  return <button type="button" className="court-boost" aria-label="专属强化" aria-pressed={on} disabled={busy}
    onClick={toggle}>{on ? '已加强' : '加强'}</button>
}

export function BasketballInvitation({ special, match, me, name, action }: {
  special: boolean; match: Match; me: string; name: string; action: Props['action']
}) {
  const [boost, setBoost] = useState(false)
  const [busy, setBusy] = useState(false)
  const [style, setStyle] = useState(savedStyle)
  const incoming = match.b === me
  const host = match.court.players[0].style
  const rivalry = (style === 'young' && host === 'kobe') || (style === 'kobe' && host === 'young')
  async function respond(type: Decision) {
    setBusy(true)
    try { await action(type, match.id, type === 'accept' ? style : undefined, special && boost) }
    finally { setBusy(false) }
  }
  return <section className='basketball-invitation' aria-label='篮球邀请'>
    <div><strong>{incoming ? `${name} 邀你打 1v1` : `等待 ${name} 接受`}</strong>
      <small>{incoming ? '对方' : '你'}选了{ROSTER[host].name} · 先得 {WIN_SCORE} 分</small>
      {incoming && <select aria-label='选择出场球风' value={style} disabled={busy} onChange={event => {
        const next = event.target.value as PlayStyle
        setStyle(next)
        rememberStyle(next)
      }}>{styles.map(s => <option key={s} value={s}>{ROSTER[s].name} · {ROSTER[s].skill}</option>)}</select>}
      {incoming && rivalry && <small>特殊对位 · 尼克杨对科比抢断加速</small>}
    </div>
    <div>
      {incoming && special && <BoostButton on={boost} toggle={() => setBoost(v => !v)} busy={busy} />}
      {incoming && <button type='button' disabled={busy} onClick={() => void respond('accept')}>接受</button>}
      <button type='button' disabled={busy} onClick={() => void respond(incoming ? 'decline' : 'leave')}>{incoming ? '拒绝' : '取消'}</button>
    </div>
  </section>
}

export function BasketballCourt({ special, engine, me, players, match, action, onClose, courtSound }: Props) {
  const [session] = useState(() => new CourtSession(courtSound))
  const [choice, setChoice] = useState<Choice>('menu')
  const [style, setStyle] = useState(savedStyle)
  const selected = ROSTER[style]
  const [botStyle, setBotStyle] = useState<PlayStyle>()
  const opponent = botStyle ?? (style === 'young' ? 'kobe' : style === 'kobe' ? 'young' : undefined)
  const specialDuel = (style === 'young' && opponent === 'kobe') || (style === 'kobe' && opponent === 'young')
  const [online, setOnline] = useState<Match | null>(null)
  const [predicted, setPredicted] = useState(() => snapshot(session.court))
  const [network, setNetwork] = useState('')
  const [boost, setBoost] = useState(false)
  const [busy, setBusy] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [sound, setSound] = useState(courtSound.isEnabled)
  const [nextMove, setNextMove] = useState<DriveMove>()
  const [pending, setPending] = useState(false)
  const heldKeys = useRef(new Set<string>())
  const stick = useRef<HTMLSpanElement>(null)
  const needle = useRef<HTMLSpanElement>(null)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const shotPointer = useRef<number | null>(null)
  const pressY = useRef(0)
  const exitButton = useRef<HTMLButtonElement>(null)
  const shootButton = useRef<HTMLButtonElement>(null)
  const settings = useRef<{ active: boolean; paused: boolean; inputLocked?: boolean; canSteer?: boolean; opponent?: HallPlayer['figure']; previewStyle?: PlayStyle }>({
    active: false, paused: false,
  })

  const valid = match && match.status !== 'pending' && match.reason !== 'declined' && match.reason !== 'expired' ? match : null
  const duel = valid?.status === 'done' || (valid && valid.id !== online?.id) ? valid : online
  const active = !!duel || isTraining(choice)
  const rivalId = match && (match.a === me ? match.b : match.a)
  const rival = players.find(p => p.id === rivalId)
  const side = duel?.b === me ? 1 : 0
  const court = duel?.court ?? predicted
  const versus = court.mode === 'duel'
  const myTurn = court.turn === side
  const ready = (!duel || duel.ready) && !network && !leaving
  // 倒计时只记录推杆方向，开球前由 CourtSession 锁住移动和所有动作。
  const canSteer = !network && !leaving && !busy && !court.finished && (!duel || duel.status === 'playing')
  // Use predicted input availability, but never a predicted online score or turn.
  const controls = duel?.ready && court.turn === predicted.turn && predicted.mode === 'duel' ? predicted : court
  const finish = finishFor(controls, side)
  const primary = finish ? finishes[finish].action : controls.players[side].style === 'kobe' ? '后仰' : '投篮'
  const canAct = ready && !pending && (myTurn ? !!finish || canQueueShot(controls, side) || canShoot(controls, side) : canBlock(controls, side))
  const rivalFigure = duel ? rival?.figure ?? null : versus ? null : undefined
  const connectedId = valid?.status === 'playing' ? valid.id : undefined
  const initial = useRef(valid)

  useEffect(() => {
    initial.current = valid
    settings.current = { active, paused: (leaving && !duel) || court.finished,
      inputLocked: !ready || court.finished || busy, canSteer, opponent: rivalFigure,
      previewStyle: !active && choice === 'roster' ? style : undefined }
  }, [valid, active, leaving, court.finished, rivalFigure, choice, style, ready, busy, duel, canSteer])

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
    let lastProgress = -1
    hall.showBasketball((dt, yaw) => {
      const cfg = settings.current
      if (cfg.active && !cfg.paused && !document.hidden) session.step(dt, yaw)
      const c = session.court, i = session.side, p = c.players[i]
      // 按住投篮被断球后，旧手指即使还没抬起，也不能挡住另一指起跳封盖。
      if (c.turn !== i) shotPointer.current = null
      // Pointer feedback is painted once per animation frame without rerendering React.
      if (needle.current) {
        const held = session.began
        const progress = held == null ? 0 : Math.min(1, (performance.now() - held) / shotTime(p))
        if (progress !== lastProgress) {
          needle.current.style.transform = `translate3d(${(progress - 1) * 100}%,0,0)`
          lastProgress = progress
        }
        const green = held != null && Math.abs(progress - shotCenter(c, i)) <= timingWindow(c, i, c.mode !== 'duel')
        const meter = needle.current.parentElement
        if (meter && meter.hasAttribute('data-green') !== green) meter.toggleAttribute('data-green', green)
      } else lastProgress = -1
      if (cfg.active) {
        const nextHud = [shotCenter(c, i),
          canQueueShot(c, i), session.nextMove, canTaunt(c, i), !!c.players[0].fall, !!c.players[1].fall, !!c.players[c.turn].taunt,
          c.mode, c.turn, c.attempts, c.makes, c.result, c.shot, c.finished, !!c.ball, Math.ceil(c.seconds),
          Math.ceil(p.cooldown * 10), Math.ceil(p.dashCooldown * 10), !!p.dashLeft, p.charging,
          p.style, p.move, p.chain, p.jumper, finishFor(c, i), c.ball?.finish, acceptsMove(c, i), canBlock(c, i),
          canIntercept(c, i), session.interceptPending, Math.ceil(p.interceptCooldown * 10), !!p.interceptLeft,
          c.interception?.seq, !!c.interception?.left, c.players[1].style,
          p.charging ? timingWindow(c, i, c.mode !== 'duel') : 0, shotValue(p),
        ].join('/')
        if (lastHud !== nextHud) {
          lastHud = nextHud
          setPending(session.interceptPending)
          setNextMove(session.nextMove)
          setPredicted(snapshot(c))
        }
      }
      return { court: c, confirmed: session.confirmed, paused: cfg.paused, side: session.side, opponent: cfg.opponent, preview: !cfg.active, previewStyle: cfg.previewStyle, sound: session.sound }
    })
    return () => {
      hall.hideBasketball()
      session.sound.dispose()
    }
  }, [engine, session])

  const clearMotion = useCallback(() => {
    drag.current = null
    session.steer(0, 0)
    if (stick.current) stick.current.style.transform = ''
  }, [session])

  const resetInput = useCallback(() => {
    heldKeys.current.clear()
    clearMotion()
    session.clearBuffer()
    shotPointer.current = null
    session.end(true)
  }, [clearMotion, session])

  function start(mode: Training) {
    resetInput()
    session.sound.unlock()
    session.start(mode, style, mode === 'rookie' || mode === 'pro' ? opponent : undefined, special && boost)
    setPredicted(snapshot(session.court))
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
    const keys = heldKeys.current
    const update = () => {
      const axis = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
      session.steer(axis('d', 'arrowright') - axis('a', 'arrowleft'), axis('s', 'arrowdown') - axis('w', 'arrowup'))
    }
    const keyDown = (e: KeyboardEvent) => {
      const cfg = settings.current
      if (!cfg.active || session.court.finished) return
      if (e.key === 'Escape') {
        if (e.repeat || busy) return
        e.preventDefault()
        resetInput()
        session.sound.stopVoice()
        setLeaving(v => !v)
        return
      }
      const key = e.key.toLowerCase()
      if (cfg.paused || (cfg.inputLocked && !(cfg.canSteer && motionKeys.has(key)))) return
      if (motionKeys.has(key) && !drag.current) {
        e.preventDefault()
        keys.add(key)
        update()
      } else if (e.code === 'Space' && !(e.target as HTMLElement)?.closest('button:not(.basketball-shoot)')) {
        e.preventDefault()
        if (!e.repeat && shotPointer.current == null) session.begin()
      } else if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const skill = skills.find(item => item.key === key)
        if (key === 'shift') session.drive()
        else if (key === 't') session.taunt()
        else if (key === 'e') session.intercept()
        else if (skill) session.drive(skill.move)
      }
    }
    const keyUp = (e: KeyboardEvent) => {
      if (motionKeys.has(e.key.toLowerCase())) {
        keys.delete(e.key.toLowerCase())
        if (!drag.current) update()
      } else if (e.code === 'Space' && shotPointer.current == null) session.end(false)
    }
    const blur = () => {
      session.sound.stopVoice()
      resetInput()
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
  }, [session, busy, resetInput])

  const rivals = players.filter(p => p.online && p.id !== me)
  const windowSize = timingWindow(controls, side, !versus)
  const player = controls.players[side]
  const opponentStyle = court.players[side === 0 ? 1 : 0].style
  const rivalName = ROSTER[opponentStyle].name
  const boosted = isYoungRival(court, side)
  const defense = defenseSkill(controls, side)
  const defenseReady = ready && !pending && canIntercept(controls, side)
  const defenseName = defense === 'elbow' ? '肘击拦截' : '抢断'
  const turnover = court.interception?.left && !controls.ball && !player.charging ? court.interception : null
  const stolen = turnover && turnover.side === side
  const turnoverText = turnover?.kind === 'steal' ? ROSTER[court.players[court.turn].style].name + '抢断' : '科比肘击拦截'
  const drive = ready && acceptsMove(controls, side)
  const chain = myTurn && player.chain > 0 && !controls.ball && !player.charging
  const finisher = court.ball?.finish ? finishes[court.ball.finish].name : null
  const wideCross = player.style === 'young'
  const jumper = court.players[court.turn].jumper
  const jumpName = jumper === 'fade' ? '后仰跳投' : jumper === 'pullup' ? '急停跳投' : null
  const opponentName = duel ? `${rivalName} · ${rival?.name ?? '对手'}` : `陪练 · ${rivalName}`
  const outcome = !versus ? '训练完成' : court.winner == null ? '平局' : court.winner === side ? '你赢了' : '对方获胜'
  const feedback = network || (duel && !duel.ready ? '准备开球 · 可先推摇杆' : player.charging ? '' :
    controls.players[controls.turn].taunt ? celebrations[controls.players[controls.turn].style] + (myTurn ? ' · 小心被抢断' : ' · 趁机抢断') :
    controls.players[1 - controls.turn].fall ? (myTurn ? '晃倒对手！' : '失去平衡') :
    turnover ? turnoverText + (stolen ? '成功' : ' · 丢球') :
    nextMove && myTurn && !controls.ball ? `下一招 · ${moveNames[nextMove]}` :
    chain ? `${wideCross && player.move === 'cross' ? '大变向' : moveNames[player.move]}${player.chain > 1 ? ' · ' + player.chain + ' 连招' : ''}` :
    court.result === 'blocked' ? (court.ball ? myTurn : !myTurn) ? '被封盖' : '封盖成功' :
    court.ball ? court.result === 'made' ? `${finisher ?? jumpName ?? '命中'}  +${court.points}` :
      finisher ? myTurn ? finisher : `对手 · ${finisher}` :
      court.shot === 'green' ? jumpName ?? '完美出手' : court.shot === 'early' ? '出手偏早' : '出手偏晚' :
      court.result === 'clock' ? '进攻超时' : court.result === 'missed' ?
        court.shot === 'early' ? '偏短 · 再多按一会' : court.shot === 'late' ? '偏长 · 早点松手' : '未命中' : '')
  const highlight = network || turnover ? undefined :
    court.ball && court.result === 'made' ? court.ball.dunk ? 'dunk' : court.shot === 'green' ? 'perfect' : 'made' :
    controls.players[1 - controls.turn].fall ? 'fall' : court.ball && court.result === 'blocked' ? 'block' : undefined
  const title = duel ? '在线 1v1' : isTraining(choice) ? titles[choice] : '黎安篮球场'
  const fixed = court.mode === 'spots'
  const attempts = court.attempts - (court.ball && !court.ball.made ? 1 : 0)
  const accuracy = attempts ? Math.round(court.makes * 100 / attempts) + '%' : '—'
  const time = Math.ceil(court.seconds)
  const cooldown = Math.ceil(player.cooldown * 10) / 10
  const defenseHint = player.fall ? '站稳后再防守' : !defense || player.interceptCooldown > 0 || player.blockLeft > 0 ? '提前卡位，起跳封盖' :
    pending ? '等待判定' : defenseReady ? `现在可以${defenseName}` :
    defense === 'elbow' || player.style === 'guard' ? '前后贴防，避开换手' : `靠近${rivalName}可${defenseName}`
  const hint = !myTurn ? defenseHint : finish ? `轻点 · ${finishes[finish].name}` :
    player.charging && jumpName ? `${jumpName} · 绿区松手` :
    boosted ? '对位加成 · 绿区 +35%' :
    player.style === 'kobe' ? '按住后仰，绿区松手' :
    player.charging && versus ? '绿区松手 · 上滑假投' : shotValue(player) === 3 && player.style === 'sniper' ?
      '远投加成 · 绿区松手' : '按住投篮，绿区松手'
  function release(id: number, cancel: boolean) {
    if (shotPointer.current !== id) return
    shotPointer.current = null
    session.end(cancel)
  }

  return <section className='basketball-screen' aria-label='校园篮球' data-active={active} data-selecting={!active && choice === 'roster'} onContextMenu={e => e.preventDefault()}
    onPointerDownCapture={() => { if (active && sound) session.sound.unlock() }}>
    <header className='basketball-top'>
      <button ref={exitButton} type='button' aria-label='返回大厅' onClick={requestExit}><IconArrowLeft />大厅</button>
      <h2>{title}</h2>
      <div className='basketball-tools'>
        {active && !duel && !court.finished && <button type='button' aria-label='暂停' onClick={() => {
          resetInput()
          session.sound.stopVoice()
          setLeaving(true)
        }}><IconPlayerPause /></button>}
        <button type='button' aria-label={sound ? '关闭音效' : '打开音效'} onClick={() => {
          session.sound.setEnabled(!sound)
          if (!sound) session.sound.unlock()
          setSound(!sound)
        }}>{sound ? <IconVolume /> : <IconVolumeOff />}</button>
        {special && !active && match?.status !== 'pending' &&
          <BoostButton on={boost} toggle={() => setBoost(v => !v)} busy={busy} />}
      </div>
    </header>

    {match?.status === 'pending' && <BasketballInvitation special={special} key={match.id} match={match} me={me} name={rival?.name ?? '同学'} action={action} />}

    {active ? <>
      <div className='basketball-score' aria-label='记分牌'>
        <div><span>{versus ? `你 · ${ROSTER[player.style].name}` : '命中 / 出手'}</span><strong>{versus ? court.scores[side] : court.makes}{!versus && <small> / {court.attempts}</small>}</strong></div>
        <div data-urgent={(versus || court.mode === 'timed') && time <= 3}>
          <span>{versus ? myTurn ? '你的球权' : '对方球权' : fixed ? '投篮点' : court.mode === 'free' ? '命中率' : '剩余时间'}</span>
          <strong>{fixed ? `${spotIndex(court) + 1} / ${SPOTS.length}` : court.mode === 'free' ? accuracy : `00:${String(time).padStart(2, '0')}`}</strong>
        </div>
        <div><span>{versus ? opponentName : '连中'}</span><strong>{versus ? court.scores[side === 0 ? 1 : 0] : court.streak}</strong></div>
      </div>
      {!!feedback && !court.finished && <p className='basketball-feedback' role='status' data-turnover={turnover?.kind}
        data-highlight={highlight} key={highlight ? court.attempts + highlight : 'status'}
        data-good={turnover ? stolen : !network && (chain || (myTurn && !!court.ball && court.result === 'made') ||
          (myTurn && court.shot === 'green' && court.result == null) || (highlight === 'block' && !myTurn) ||
          (highlight === 'fall' && myTurn))}>{feedback}</p>}
      {court.finished ? <section className='basketball-card basketball-result'>
        <IconBallBasketball aria-hidden='true' />
        <h3>{outcome}</h3>
        <p>{versus ? `${court.scores[side]} 比 ${court.scores[side === 0 ? 1 : 0]}${duel?.reason === 'offline' ? ' · 有玩家掉线' : duel?.reason === 'left' ? ' · 有玩家离场' : ''}`
          : `投中 ${court.makes} / ${court.attempts} 球 · 命中率 ${accuracy} · 最高连中 ${court.bestStreak}`}</p>
        {duel?.powerChange === 'boost' ? <p>加强对局 · 双方战力不变</p> : duel?.powerChange &&
          <p>{ROSTER[player.style].name}战力 {duel.powerChange[side].delta > 0 ? '+' : ''}{duel.powerChange[side].delta} · 当前 {duel.powerChange[side].points} 分</p>}
        {duel && <p>{duel.reason === 'score' && court.winner != null ? '已计入真人 1v1 排行榜' : '本局不计入排名'}</p>}
        <button type='button' onClick={duel ? onClose : () => isTraining(choice) && start(choice)}>{duel ? '返回大厅' : '再练一轮'}</button>
        {!duel && <button type='button' onClick={() => setChoice('menu')}>切换玩法</button>}
      </section> : <div className='basketball-controls'>
        {versus && myTurn && !player.charging && !controls.ball &&
          <button type='button' className='basketball-taunt' aria-keyshortcuts='T'
            aria-label={'嘲讽 · ' + celebrations[player.style]} disabled={!ready || !canTaunt(controls, side)}
            onClick={() => session.taunt()}>{player.taunt ? celebrations[player.style] : '嘲讽'}</button>}
        {fixed ? <div className='basketball-spots'><b>第 {spotIndex(court) + 1} 点</b>
          <div>{SPOTS.map((s, i) => <i key={s.x} data-reached={i <= spotIndex(court)} />)}</div>每点 2 球</div>
          : <div className='basketball-hand' aria-label='方向摇杆，键盘可用方向键'
            onPointerDown={e => {
              if (!canSteer || drag.current || e.button !== 0) return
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
          {myTurn && !fixed && <>
            <div className='basketball-skills' hidden={player.charging || !!controls.ball}>
              {skills.map(s => <button key={s.move} type='button' disabled={!drive}
                data-move={s.move} data-queued={nextMove === s.move} data-current={player.dashLeft > 0 && player.move === s.move}
                onPointerDown={e => { if (e.button === 0) { e.preventDefault(); session.drive(s.move) } }}
                onClick={e => { if (e.detail === 0) session.drive(s.move) }}>
                <svg viewBox='0 0 24 24' stroke='currentColor' strokeLinecap='round' strokeLinejoin='round' fill='none' strokeWidth='2' aria-hidden='true'>
                  <path d={s.path} />
                </svg>{wideCross && s.move === 'cross' ? '大变向' : s.name}
              </button>)}
            </div>
            <button className='basketball-dash' type='button' aria-label='突破' data-queued={nextMove === 'dash'} disabled={!drive}
              onPointerDown={e => { if (e.button === 0) { e.preventDefault(); session.drive() } }}
              onClick={e => { if (e.detail === 0) session.drive() }}><IconBolt />{!drive && player.dashCooldown > 0 ? player.dashCooldown.toFixed(1) : '突破'}</button>
          </>}
          {defense && <button type='button' className='basketball-intercept' aria-label={defenseName} aria-keyshortcuts='E'
            data-kind={defense} disabled={!defenseReady}
            onPointerDown={e => { if (e.button === 0) { e.preventDefault(); session.intercept() } }}
            onClick={e => { if (e.detail === 0) session.intercept() }}>
            {defense === 'elbow' ? <IconShieldBolt /> : <IconHandGrab />}
            {player.interceptCooldown > 0 ? player.interceptCooldown.toFixed(1) : pending ? '判定中' : defenseName}
          </button>}
          <button ref={shootButton} type='button' className='basketball-shoot' aria-label={!myTurn ? '起跳封盖' : finish ? primary : player.style === 'kobe' ? '后仰跳投，绿区松手' : '按住投篮，绿区松手'}
            data-defense={!myTurn} data-finish={finish ?? undefined} aria-disabled={!canAct}
            onPointerDown={e => {
              if (!ready || pending || shotPointer.current != null || e.button !== 0) return
              if (!session.begin() || (session.began == null && !session.queuedShot)) return
              e.currentTarget.setPointerCapture(e.pointerId)
              shotPointer.current = e.pointerId
              pressY.current = e.clientY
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
            {!myTurn && canAct ? '封盖' : controls.ball ? controls.ball.finish ? '攻筐中' : '出手中' : myTurn ? primary : cooldown ? cooldown.toFixed(1) : '封盖'}
          </button>
        </div>
        <div className='basketball-aim' data-skills={myTurn && !fixed && !player.charging} hidden={!!controls.ball || !!player.dashLeft}>
          {myTurn && (player.charging || fixed) && <div className='basketball-meter' aria-hidden='true'>
            <span className='basketball-green' style={{ left: `${(shotCenter(controls, side) - windowSize) * 100}%`, width: `${windowSize * 200}%` }} />
            <span ref={needle} className='basketball-needle' />
          </div>}
          <span className='basketball-hint'>{myTurn && versus && !player.charging && <b>{shotValue(player)} 分区</b>}{hint}</span>
        </div>
      </div>}
    </> : <section className='basketball-card' data-menu={choice === 'menu'} data-roster={choice === 'roster'}>
      {choice === 'ranking' ? <BasketballRanking initial={style} back={() => setChoice('menu')} /> : choice === 'roster' ? <>
        <div className='basketball-heading'><h3>选择球员</h3><span>{selected.role} · {selected.skill}</span></div>
        <div className='basketball-roster' role='group' aria-label='选择出场球员'>
          {styles.map(s => {
            const athlete = ROSTER[s]
            return <button type='button' key={s} aria-pressed={style === s} onClick={() => setStyle(s)}>
              <Jersey style={s} />
              <span>{athlete.name}</span>
              {style === s && <IconCheck aria-hidden='true' />}
            </button>
          })}
        </div>
        <p className='basketball-bio' aria-live='polite'>{selected.detail}</p>
        <button type='button' onClick={() => {
          rememberStyle(style)
          setBotStyle(undefined)
          if (style === 'kobe') session.sound.preloadVoice()
          setChoice('menu')
        }}>确认出场 · {selected.name}<IconChevronRight /></button>
      </> : choice === 'opponents' ? <>
        <h3>邀请在线同学</h3>
        <p>先得 {WIN_SCORE} 分获胜，线外 3 分，踩线或线内 2 分。进球连发，每回合 12 秒。贴身可抢断，嘲讽时更容易丢球。</p>
        {rivals.length ? <div className='basketball-rivals'>{rivals.map(p => <button type='button' key={p.id} disabled={busy || match?.status === 'pending'} onClick={async () => {
          setBusy(true)
          session.sound.unlock()
          try { await action('invite', p.id, style, special && boost) }
          finally { setBusy(false) }
        }}><span>{p.name}</span><span>邀请</span></button>)}</div> : <p>暂时没有其他同学在线，可以先和电脑打一场。</p>}
        <button type='button' onClick={() => setChoice('menu')}>返回玩法</button>
      </> : choice === 'difficulty' ? <>
        <div className='basketball-heading'><h3>人机单挑</h3><span>先得 {WIN_SCORE} 分获胜</span></div>
        <div className='basketball-vs'>
          <Jersey style={style} /><strong>{selected.name}</strong><i>VS</i>
          <select aria-label='选择陪练球员' value={opponent ?? ''} onChange={e => setBotStyle((e.target.value || undefined) as PlayStyle | undefined)}>
            {!['kobe', 'young'].includes(style) && <option value=''>自动选择</option>}
            {styles.map(s => <option key={s} value={s}>{ROSTER[s].name}</option>)}
          </select>
        </div>
        <p className='basketball-matchup' data-special={specialDuel}>
          {specialDuel ? '特殊对位 · 尼克杨对科比抢断加速，连招上限 3 次，投篮绿区加宽 35%。' :
            '进球连发，每回合 12 秒。反向切入可晃倒跟错方向的对手。'}
        </p>
        <button type='button' onClick={() => start('rookie')}><IconRobot /><span>新秀<small>熟悉运球、变向和封盖时机</small></span></button>
        <button type='button' onClick={() => start('pro')}><IconBolt /><span>精英<small>贴身紧逼，利用突破拉开距离</small></span></button>
        <button type='button' onClick={() => setChoice('menu')}>返回玩法</button>
      </> : <>
        <button type='button' className='basketball-selected' aria-label={`换球员，当前${selected.name}，选择球风`}
          disabled={match?.status === 'pending'} onClick={() => setChoice('roster')}>
          <Jersey style={style} /><span>{selected.name} <em>{selected.role}</em><small>{selected.skill}</small></span>
          <b>换球员</b><IconChevronRight />
        </button>
        <div className='basketball-heading'><h3>选择玩法</h3><span>{special && boost ? '专属强化 · 已开启' : '半场 · 01'}</span></div>
        <button type='button' className='basketball-feature' onClick={() => setChoice('opponents')}><IconUsers />
          <span>在线 1v1<small>邀请同学，先得 {WIN_SCORE} 分获胜</small></span><IconChevronRight /></button>
        <button type='button' onClick={() => setChoice('difficulty')}><IconRobot /><span>人机单挑<small>新秀 / 精英</small></span></button>
        <button type='button' onClick={() => start('timed')}><IconClockHour4 /><span>单人练投<small>45 秒冲刺</small></span></button>
        <button type='button' onClick={() => start('spots')}><IconTarget /><span>五点挑战<small>5 个位置投 10 球</small></span></button>
        <button type='button' onClick={() => start('free')}><IconInfinity /><span>自由训练<small>练突破和篮下终结</small></span></button>
        <button type='button' className='basketball-rank-entry' onClick={() => setChoice('ranking')}>
          <IconTrophy /><span>真人 1v1 排行榜</span><small>胜场 · 胜率 · 战力</small><IconChevronRight />
        </button>
        <p className='basketball-help'>{style === 'kobe' || style === 'young' ? selected.detail : '远处按住投篮，绿区松手。切入篮下，轻点同一个键就能上篮、拉杆或扣篮。'}</p>
      </>}
    </section>}
    {leaving && <div className='basketball-confirm' role='alertdialog' aria-modal='true' aria-labelledby='basketball-exit-title'>
      <section className='basketball-card'>
        <h3 id='basketball-exit-title'>{duel ? '返回组队大厅？' : '已暂停'}</h3>
        <p>{duel?.status === 'playing' ? '对局仍在计时，提前退出会判负。' : versus ? '上滑投篮键做假动作，利用突破拉开空间。' : `投中 ${court.makes} 球 · 命中率 ${accuracy} · 最高连中 ${court.bestStreak}`}</p>
        {!duel && !fixed && <p>{ROSTER[player.style].detail} 键盘用 J / K / L 换手，Shift 突破，空格出手或封盖。动作收尾时提前按住投篮，可直接接急停出手。{versus && '贴防按 E 抢断，持球按 T 嘲讽。'}</p>}
        <button type='button' disabled={busy} onClick={() => setLeaving(false)}>继续打球</button>
        {!duel && <button type='button' onClick={() => { setChoice('menu'); setLeaving(false) }}>切换玩法</button>}
        <button type='button' disabled={busy} onClick={() => void leave()}>退出球场</button>
      </section>
    </div>}
  </section>
}
