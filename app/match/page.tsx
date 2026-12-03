'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { IconCards, IconSparkles } from '@tabler/icons-react'
import { toast } from 'sonner'

import { Gate } from '@/components/team/gate'
import { InviteCard } from '@/components/team/invite-card'
import { Shell } from '@/components/team/shell'
import { DIM_LABEL, WEIGHTS, recommend, type Dim, type MatchResult } from '@/lib/match'
import { useTeam } from '@/lib/store'
import { Badge } from '@/registry/new-york-v4/ui/badge'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/registry/new-york-v4/ui/card'

// 抽卡流程：洗牌 → 发出 5 张背面朝上的牌 → 依次翻开，中间那张是匹配度最高的
type Phase = 'idle' | 'shuffle' | 'deal' | 'reveal' | 'done'
const DRAW = 5
const DECK = 12
const T_SHUFFLE = 1700
const T_DEAL = 700
const T_FLIP = 380
// 扇形里的位置：0 号位放第 4 名，2 号位（正中）放第 1 名
const SLOT_OF_RANK = [2, 1, 3, 0, 4]
const DIMS = Object.keys(WEIGHTS) as Dim[]
const DIM_COLOR: Record<Dim, string> = {
  activity: 'bg-orange-500',
  language: 'bg-amber-400',
  requirement: 'bg-rose-400',
  people: 'bg-violet-400',
  background: 'bg-sky-400',
  fresh: 'bg-neutral-300',
}

function CardBack({ glow }: { glow?: boolean }) {
  return (
    <div
      className='absolute inset-0 overflow-hidden rounded-xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-emerald-100 to-teal-200 shadow-sm [backface-visibility:hidden] dark:border-emerald-800 dark:from-emerald-950 dark:via-emerald-900 dark:to-teal-900'
      style={glow ? { animation: 'zd-glow 1.2s ease-in-out infinite' } : undefined}
    >
      <svg viewBox='0 0 100 150' className='size-full' aria-hidden>
        <rect x='6' y='6' width='88' height='138' rx='7' fill='none' stroke='#059669' strokeOpacity='0.45' strokeWidth='1.2' />
        <rect x='11' y='11' width='78' height='128' rx='5' fill='none' stroke='#059669' strokeOpacity='0.25' strokeWidth='0.8' strokeDasharray='2 2' />
        <g transform='translate(50 75)' fill='none' stroke='#047857' strokeOpacity='0.55'>
          <circle r='22' strokeWidth='1' />
          <circle r='15' strokeWidth='0.6' strokeOpacity='0.6' />
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1='0' y1='-22' x2='0' y2='-30' strokeWidth='1' transform={`rotate(${i * 45})`} />
          ))}
          <path d='M-6 -8 A10 10 0 1 0 6 -8 A8 8 0 1 1 -6 -8 Z' fill='#10b981' fillOpacity='0.55' stroke='none' />
        </g>
        {[
          [22, 26],
          [78, 26],
          [22, 124],
          [78, 124],
        ].map(([x, y]) => (
          <path key={`${x}-${y}`} d={`M${x} ${y - 5} L${x + 1.5} ${y - 1.5} L${x + 5} ${y} L${x + 1.5} ${y + 1.5} L${x} ${y + 5} L${x - 1.5} ${y + 1.5} L${x - 5} ${y} L${x - 1.5} ${y - 1.5} Z`} fill='#34d399' fillOpacity='0.7' />
        ))}
      </svg>
    </div>
  )
}

function CardFront({ r, rank }: { r: MatchResult; rank: number }) {
  const best = rank === 0
  return (
    <div
      className={`absolute inset-0 flex flex-col gap-1 overflow-hidden rounded-xl border-2 bg-gradient-to-b p-2 text-left [backface-visibility:hidden] [transform:rotateY(180deg)] sm:p-2.5 ${
        best ? 'border-emerald-300 from-white to-emerald-100 dark:border-emerald-700 dark:from-emerald-950 dark:to-teal-950' : 'border-emerald-200 from-white to-emerald-50 dark:border-emerald-900 dark:from-neutral-900 dark:to-emerald-950/50'
      }`}
      style={best ? { animation: 'zd-glow 1.6s ease-in-out infinite' } : undefined}
    >
      <div className='flex items-center justify-between'>
        <span className='text-[10px] font-medium text-emerald-700 dark:text-emerald-300'>{best ? '★ 最佳' : `第 ${rank + 1}`}</span>
        <span className='text-[10px] text-muted-foreground'>{r.invite.category.replace('搭子', '')}</span>
      </div>
      <div className='text-center'>
        <div className='text-2xl leading-none font-bold text-emerald-600 tabular-nums sm:text-3xl dark:text-emerald-400'>{r.score}</div>
        <div className='text-[9px] text-muted-foreground'>匹配度</div>
      </div>
      <p className='line-clamp-4 text-[10px] leading-snug font-medium sm:line-clamp-3 sm:text-xs'>{r.invite.what}</p>
      <p className='mt-auto hidden line-clamp-2 text-[10px] leading-snug text-muted-foreground sm:block'>{r.reasons[0] ?? '标签重合较少'}</p>
    </div>
  )
}

function Breakdown({ r }: { r: MatchResult }) {
  const lang = r.invite.category === '语言搭子'
  const max = DIMS.reduce((s, d) => s + (d === 'language' && !lang ? 0 : WEIGHTS[d]), 0)
  return (
    <div className='flex flex-col gap-1.5 rounded-md bg-muted/60 p-2'>
      <div className='flex h-1.5 w-full overflow-hidden rounded-full bg-background'>
        {DIMS.filter((d) => d !== 'language' || lang).map((d) => {
          const v = (WEIGHTS[d] * Math.min(1, r.parts[d])) / max
          return <div key={d} className={DIM_COLOR[d]} style={{ width: `${v * 100}%` }} title={`${DIM_LABEL[d]} ${Math.round(v * 100)} 分`} />
        })}
      </div>
      <p className='line-clamp-2 text-[11px] text-muted-foreground'>{r.reasons.length ? r.reasons.join(' · ') : '标签重合较少，可以先私信聊聊'}</p>
    </div>
  )
}

function Match() {
  const { profile, invites, report, isMine, hasJoined, openPanel } = useTeam()
  const [phase, setPhase] = useState<Phase>('idle')
  const [drawn, setDrawn] = useState<MatchResult[]>([])
  const [flipped, setFlipped] = useState(0)
  const [all, setAll] = useState<MatchResult[]>([])
  const [showAll, setShowAll] = useState(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const tagCount = (profile?.interests.length ?? 0) + (profile?.games.length ?? 0)
  const results = all

  if (!profile) return null

  const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms))

  const start = () => {
    if (phase === 'shuffle' || phase === 'deal' || phase === 'reveal') return
    timers.current.forEach(clearTimeout)
    timers.current = []
    const rs = recommend(profile, invites, Date.now(), (i) => isMine(i) || hasJoined(i))
    if (!rs.length) {
      toast.error('暂时没有可加入的邀请，稍后再来看看')
      return
    }
    setAll(rs)
    setDrawn(rs.slice(0, DRAW))
    setShowAll(false)
    setFlipped(0)
    setPhase('shuffle')
    later(T_SHUFFLE, () => setPhase('deal'))
    later(T_SHUFFLE + T_DEAL, () => setPhase('reveal'))
    // 从第 5 名翻到第 1 名，最后翻开正中间的最佳匹配
    const n = Math.min(DRAW, rs.length)
    for (let k = 1; k <= n; k++) later(T_SHUFFLE + T_DEAL + k * T_FLIP, () => setFlipped(k))
    later(T_SHUFFLE + T_DEAL + n * T_FLIP + 500, () => setPhase('done'))
  }

  const busy = phase === 'shuffle' || phase === 'deal' || phase === 'reveal'
  const n = drawn.length
  const onReport = (id: string) => {
    const author = report(id)
    if (author) toast.success(`已举报，${author} 已被封禁，其邀请已下架`)
  }

  return (
    <>
      <Card className='zd-anim mx-auto w-full max-w-3xl overflow-hidden'>
        <CardHeader>
          <CardTitle className='flex items-center gap-2'>
            <IconCards className='size-5 text-orange-500' /> 一键匹配
          </CardTitle>
          <CardDescription>洗牌后按你的标签给每张可加入的邀请打分，抽出匹配度最高的 5 张，正中间发光的就是最适合你的搭子</CardDescription>
        </CardHeader>
        <CardContent className='flex flex-col items-center gap-5'>
          {tagCount === 0 && (
            <p className='w-full rounded-lg border border-dashed border-orange-300 bg-orange-50 p-3 text-xs text-orange-800 dark:border-orange-900 dark:bg-orange-950/40 dark:text-orange-200'>
              你还没有选兴趣和游戏标签，匹配只能参考学校，结果不准。先去 <Link href='/profile' className='font-medium underline'>我的标签</Link> 选几个吧。
            </p>
          )}

          {/* 牌桌 */}
          <div
            className='relative h-[min(64vw,300px)] w-full overflow-hidden rounded-2xl border bg-gradient-to-br from-orange-50 via-amber-50 to-white [perspective:1200px] dark:from-orange-950/40 dark:via-neutral-900 dark:to-neutral-900'
            style={{ '--cw': 'min(22vw, 120px)', '--gap': 'min(17vw, 92px)' } as CSSProperties}
          >
            {/* 虚化的试验区标志水印 */}
            {/* eslint-disable-next-line @next/next/no-img-element -- 纯装饰水印，不需要图片优化 */}
            <img
              src='/lingshui-zone.png'
              alt=''
              aria-hidden
              draggable={false}
              className='pointer-events-none absolute top-1/2 left-1/2 w-[min(70%,320px)] -translate-x-1/2 -translate-y-1/2 opacity-30 mix-blend-multiply blur-[3px] select-none dark:opacity-15 dark:mix-blend-normal'
            />
            {/* 洗牌时的一叠牌 */}
            {(phase === 'idle' || phase === 'shuffle') &&
              Array.from({ length: DECK }, (_, i) => (
                <div
                  key={`d${i}`}
                  className='absolute top-1/2 left-1/2 aspect-[2/3] w-(--cw)'
                  style={{
                    marginLeft: 'calc(var(--cw) / -2)',
                    marginTop: `calc(var(--cw) * -0.75 - ${i * 0.8}px)`,
                    ['--dir' as string]: i % 2 ? 1 : -1,
                    animation: phase === 'shuffle' ? `zd-riffle ${560 + (i % 4) * 60}ms ease-in-out ${(i % 6) * 70}ms 3` : undefined,
                    zIndex: i,
                  }}
                >
                  <CardBack />
                </div>
              ))}

            {/* 发出的 5 张牌：先飞到扇形位置，再依次翻面 */}
            {(phase === 'deal' || phase === 'reveal' || phase === 'done') &&
              drawn.map((r, rank) => {
                const slot = SLOT_OF_RANK[rank]
                const off = slot - 2
                const order = n - rank // 第 5 名最先翻
                const open = flipped >= order
                const best = rank === 0
                const dealt = phase !== 'deal'
                return (
                  <button
                    key={r.invite.id}
                    type='button'
                    disabled={!open}
                    onClick={() => openPanel('invite', r.invite.id)}
                    className='absolute top-1/2 left-1/2 aspect-[2/3] w-(--cw) cursor-pointer transition-transform duration-700 ease-out [transform-style:preserve-3d] disabled:cursor-default'
                    style={{
                      marginLeft: 'calc(var(--cw) / -2)',
                      marginTop: 'calc(var(--cw) * -0.75)',
                      zIndex: best ? 10 : 5 - Math.abs(off),
                      transform: dealt
                        ? `translateX(calc(var(--gap) * ${off})) translateY(${Math.abs(off) * 10 - (best && open ? 14 : 0)}px) rotate(${off * 7}deg) scale(${best && open ? 1.12 : 1})`
                        : 'translateY(0) scale(0.9)',
                      transitionDelay: phase === 'deal' ? '0ms' : `${slot * 40}ms`,
                    }}
                    aria-label={open ? `第 ${rank + 1} 名：${r.invite.what}，匹配度 ${r.score}` : '未翻开的牌'}
                  >
                    <div
                      className='relative size-full transition-transform duration-500 [transform-style:preserve-3d]'
                      style={{ transform: open ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
                    >
                      <CardBack glow={best && phase === 'reveal' && !open} />
                      <CardFront r={r} rank={rank} />
                    </div>
                    {best && open && (
                      <span aria-hidden className='pointer-events-none absolute inset-0'>
                        {Array.from({ length: 10 }, (_, k) => {
                          const a = (k / 10) * Math.PI * 2
                          return (
                            <span
                              key={k}
                              className='absolute top-1/2 left-1/2 size-1.5 rounded-full bg-emerald-400'
                              style={{ ['--sx' as string]: `${Math.cos(a) * 90}px`, ['--sy' as string]: `${Math.sin(a) * 110}px`, animation: `zd-sparkle 900ms ease-out ${k * 30}ms both` }}
                            />
                          )
                        })}
                      </span>
                    )}
                  </button>
                )
              })}

            {phase === 'idle' && (
              <p className='absolute inset-x-0 bottom-3 text-center text-xs text-muted-foreground'>点下方按钮洗牌抽卡</p>
            )}
            {phase === 'done' && (
              <p className='absolute inset-x-0 bottom-2 text-center text-[11px] text-muted-foreground'>点牌查看详情</p>
            )}
          </div>

          <Button size='lg' onClick={start} disabled={busy} className='min-w-40 bg-orange-600 text-white hover:bg-orange-700'>
            <IconSparkles />
            {phase === 'shuffle' ? '洗牌中…' : phase === 'deal' ? '发牌中…' : phase === 'reveal' ? '翻牌中…' : phase === 'done' ? '重新洗牌' : '洗牌抽卡'}
          </Button>

          <div className='flex w-full flex-col gap-2'>
            <p className='text-xs font-medium'>匹配度怎么算（满分 100）</p>
            <div className='grid gap-x-6 gap-y-1.5 sm:grid-cols-2'>
              {DIMS.map((d) => (
                <div key={d} className='flex items-center gap-2 text-xs'>
                  <span className={`size-2 shrink-0 rounded-full ${DIM_COLOR[d]}`} />
                  <span className='w-16 shrink-0 text-muted-foreground'>{DIM_LABEL[d]}</span>
                  <div className='h-1.5 flex-1 overflow-hidden rounded-full bg-muted'>
                    <div className={`h-full ${DIM_COLOR[d]}`} style={{ width: `${(WEIGHTS[d] / 45) * 100}%` }} />
                  </div>
                  <span className='w-6 text-right tabular-nums'>{WEIGHTS[d]}</span>
                </div>
              ))}
            </div>
            <p className='text-[11px] text-muted-foreground'>
              「活动契合」看邀请要做的事有没有命中你选的兴趣、游戏和在学语言，没命中的邀请总分减半；语言互补只算语言搭子。只推荐还在招募、你还没加入的邀请。
            </p>
          </div>
        </CardContent>
      </Card>

      {phase === 'done' && results.length > 0 && (
        <div className='mx-auto flex w-full max-w-5xl flex-col gap-3'>
          <div className='flex flex-wrap items-center gap-2'>
            <button type='button' onClick={() => setShowAll(false)}>
              <Badge variant={!showAll ? 'selected' : 'outline'}>抽到的 {Math.min(DRAW, results.length)} 张</Badge>
            </button>
            <button type='button' onClick={() => setShowAll(true)}>
              <Badge variant={showAll ? 'selected' : 'outline'}>全部推荐 {results.length}</Badge>
            </button>
            <span className='ml-auto text-xs text-muted-foreground'>按匹配度从高到低</span>
          </div>
          <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3'>
            {(showAll ? results : results.slice(0, DRAW)).map((r, i) => (
              <div key={r.invite.id} className='flex flex-col gap-1'>
                <span className='text-xs text-muted-foreground'>第 {i + 1} 位</span>
                <InviteCard invite={r.invite} score={r.score} onReport={onReport} extra={<Breakdown r={r} />} />
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

export default function Page() {
  return (
    <Shell title='一键匹配'>
      <Gate>
        <Match />
      </Gate>
    </Shell>
  )
}
