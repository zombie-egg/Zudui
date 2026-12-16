'use client'

import { useEffect, useState } from 'react'
import { IconFlag, IconX } from '@tabler/icons-react'

import type { HallPlayer } from '@/lib/figure'
import { SIZE, type GameView } from '@/lib/gomoku'
import { Avatar, AvatarFallback, AvatarImage } from '@/registry/new-york-v4/ui/avatar'
import { Button } from '@/registry/new-york-v4/ui/button'
import { FigurePreview } from './figure-preview'

type Act = (body: Record<string, unknown>) => void

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [active])
  return now
}

const secs = (ms: number) => Math.max(0, Math.ceil(ms / 1000))

// 被邀请或等待对方回应时的小卡片，不打断大厅里的走动
export function GameInviteCard({ game, me, nameOf, onAct }: { game: GameView; me: string; nameOf: (id: string) => string; onAct: Act }) {
  const now = useNow(true)
  const left = secs(game.expires - now)
  const incoming = game.b === me
  return (
    <div className='game-invite' role='alertdialog' aria-label='五子棋对弈邀请'>
      <span className='game-invite-icon' aria-hidden='true'>⚫⚪</span>
      <div className='min-w-0'>
        <b>{incoming ? `${nameOf(game.a)} 邀请你下五子棋` : `等待 ${nameOf(game.b)} 接受对弈`}</b>
        <p>{incoming ? '对方执黑先手，你执白' : '你执黑先手'} · {left} 秒内有效</p>
      </div>
      {incoming ? (
        <div className='game-invite-actions'>
          <Button size='sm' variant='outline' onClick={() => onAct({ type: 'respond', id: game.id, accept: false })}>拒绝</Button>
          <Button size='sm' onClick={() => onAct({ type: 'respond', id: game.id, accept: true })}>应战</Button>
        </div>
      ) : (
        <Button size='sm' variant='outline' onClick={() => onAct({ type: 'cancel', id: game.id })}>取消</Button>
      )}
    </div>
  )
}

function Seat({ player, name, stone, turn, left, top }: { player?: HallPlayer; name: string; stone: 'b' | 'w'; turn: boolean; left: number | null; top?: boolean }) {
  return (
    <div className='arena-seat' data-top={top ? 'true' : 'false'} data-turn={turn ? 'true' : 'false'}>
      <div className='arena-figure'>
        {player?.figure ? <FigurePreview figure={player.figure} className='arena-figure-3d' /> : (
          <Avatar className='size-14'>
            {player?.avatar && <AvatarImage src={player.avatar} alt='' />}
            <AvatarFallback>{name.slice(0, 1)}</AvatarFallback>
          </Avatar>
        )}
      </div>
      <div className='arena-seat-info'>
        <b><i className={`arena-stone arena-stone-${stone}`} aria-hidden='true' />{name}</b>
        <span>{turn ? (left !== null ? `思考中 · ${left} 秒` : '思考中') : stone === 'b' ? '执黑' : '执白'}</span>
      </div>
    </div>
  )
}

// 擂台：两人分坐棋盘两端，自己在下方。手机上先点一下预览落点，再点一次确认，避免误触
export function GomokuArena({ game, me, players, nameOf, onAct, onClose }: {
  game: GameView
  me: string
  players: HallPlayer[]
  nameOf: (id: string) => string
  onAct: Act
  onClose: () => void
}) {
  const [pending, setPending] = useState<number | null>(null)
  const playing = game.status === 'playing'
  const now = useNow(playing)
  const rival = game.a === me ? game.b : game.a
  const myStone = game.a === me ? 'b' : 'w'
  const myTurn = playing && game.turn === me
  const left = playing ? secs(game.expires - now) : null
  const win = new Set(game.line)

  useEffect(() => setPending(null), [game.moves, game.status])

  function tap(cell: number) {
    if (!myTurn || game.board[cell] !== '.') return
    if (pending === cell) {
      setPending(null)
      onAct({ type: 'move', id: game.id, cell })
    } else setPending(cell)
  }

  const result =
    game.status === 'done'
      ? game.reason === 'draw'
        ? '平局，棋盘下满了'
        : `${game.winner === me ? '你赢了' : `${nameOf(game.winner ?? rival)} 赢了`}${game.reason === 'resign' ? '（对方认输）' : game.reason === 'timeout' ? '（对方超时）' : ''}`
      : null
  const status = result ?? (myTurn ? (pending !== null ? '再点一次同一位置确认落子' : '轮到你落子') : `等待 ${nameOf(rival)} 落子`)

  const pad = 0.5
  const cells = Array.from({ length: SIZE * SIZE }, (_, i) => i)
  return (
    <div className='arena' role='dialog' aria-label='五子棋擂台'>
      <div className='arena-head'>
        <b>五子棋擂台</b>
        <span>{SIZE}×{SIZE} · 连成五子获胜 · 每手限时 90 秒</span>
        {result || !playing ? (
          <button type='button' className='arena-close' aria-label='离开擂台' onClick={onClose}><IconX /></button>
        ) : null}
      </div>
      <Seat top player={players.find((p) => p.id === rival)} name={nameOf(rival)} stone={myStone === 'b' ? 'w' : 'b'} turn={playing && game.turn === rival} left={left} />
      <div className='arena-board-wrap'>
        <svg className='arena-board' viewBox={`0 0 ${SIZE} ${SIZE}`} role='grid' aria-label='棋盘'>
          <rect x='0' y='0' width={SIZE} height={SIZE} rx='0.4' className='arena-wood' />
          {Array.from({ length: SIZE }, (_, k) => (
            <g key={k} className='arena-line'>
              <line x1={pad} y1={k + pad} x2={SIZE - pad} y2={k + pad} />
              <line x1={k + pad} y1={pad} x2={k + pad} y2={SIZE - pad} />
            </g>
          ))}
          {[3, 9, 15].flatMap((x) => [3, 9, 15].map((y) => <circle key={`${x}-${y}`} cx={x + pad} cy={y + pad} r='0.12' className='arena-dot' />))}
          {cells.map((i) => {
            const c = game.board[i]
            const x = (i % SIZE) + pad
            const y = Math.floor(i / SIZE) + pad
            return (
              <g key={i} onClick={() => tap(i)} className={myTurn && c === '.' ? 'arena-cell arena-cell-open' : 'arena-cell'}>
                <rect x={x - 0.5} y={y - 0.5} width='1' height='1' fill='transparent' />
                {c !== '.' && <circle cx={x} cy={y} r='0.42' className={`arena-piece arena-piece-${c}${win.has(i) ? ' arena-piece-win' : ''}`} />}
                {c !== '.' && game.last === i && <circle cx={x} cy={y} r='0.12' className='arena-last' />}
                {c === '.' && pending === i && <circle cx={x} cy={y} r='0.4' className={`arena-piece arena-piece-${myStone} arena-ghost`} />}
              </g>
            )
          })}
        </svg>
      </div>
      <Seat player={players.find((p) => p.id === me)} name={`${nameOf(me)}（我）`} stone={myStone} turn={myTurn} left={left} />
      <div className='arena-foot'>
        <p role='status' data-result={result ? 'true' : 'false'}>{status}</p>
        {playing ? (
          <Button variant='outline' size='sm' onClick={() => { if (confirm('确定认输吗？')) onAct({ type: 'resign', id: game.id }) }}><IconFlag />认输</Button>
        ) : (
          <Button size='sm' onClick={onClose}>回到大厅</Button>
        )}
      </div>
    </div>
  )
}
