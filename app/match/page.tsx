'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { IconCards, IconSparkles, IconVolume, IconVolumeOff } from '@tabler/icons-react'
import { toast } from 'sonner'

import { Gate } from '@/components/team/gate'
import { InviteCard } from '@/components/team/invite-card'
import { Shell } from '@/components/team/shell'
import { DIM_LABEL, WEIGHTS, recommend, type Dim, type MatchResult } from '@/lib/match'
import { useSettings } from '@/lib/settings'
import { useTeam } from '@/lib/store'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/registry/new-york-v4/ui/card'

// 抽卡流程：洗牌 → 从牌堆抽出一张 → 翻开。每次只抽一张：
// 第一次是匹配度最高的，再洗牌就按匹配度往下抽还没抽过的，前 POOL 名都抽过一遍后从头再来
type Phase = 'idle' | 'shuffle' | 'deal' | 'reveal' | 'done'
const POOL = 10
const PAGE = 9
const DECK = 12
const T_SHUFFLE = 1700
const T_DEAL = 650
const T_FLIP = 550
const DIMS = Object.keys(WEIGHTS) as Dim[]
const DIM_COLOR: Record<Dim, string> = {
  activity: 'bg-orange-500',
  language: 'bg-amber-400',
  requirement: 'bg-rose-400',
  people: 'bg-violet-400',
  background: 'bg-sky-400',
  fresh: 'bg-neutral-300',
}

function makeShuffleBuffer(context: AudioContext) {
  const rate = context.sampleRate
  const buffer = context.createBuffer(1, Math.ceil(rate * 0.62), rate)
  const samples = buffer.getChannelData(0)
  // 两次滑牌各分几下擦声，最后轻点一下收牌。
  const strokes = [[0, 0.085, 0.45], [0.05, 0.1, 0.7], [0.12, 0.12, 0.55], [0.27, 0.095, 0.63], [0.33, 0.12, 0.8], [0.41, 0.13, 0.47], [0.53, 0.07, 0.38]]
  const smoothing = 1 - Math.exp(-2 * Math.PI * 3100 / rate)
  const bassSmoothing = 1 - Math.exp(-2 * Math.PI * 420 / rate)
  for (const [offset, length, strength] of strokes) {
    const start = Math.floor(offset * rate)
    let paper = 0
    let bass = 0
    for (let i = 0; i < length * rate; i++) {
      const t = i / rate
      const noise = Math.random() * 2 - 1
      paper += smoothing * (noise - paper)
      bass += bassSmoothing * (noise - bass)
      const attack = Math.min(t / 0.004, 1)
      const rustle = (paper - bass) * (1 - t / length) ** 2
      const tap = Math.sin(2 * Math.PI * 310 * t) * Math.exp(-140 * t)
      samples[start + i] += strength * attack * (0.33 * rustle + 0.10 * tap)
    }
  }
  return buffer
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
        <span className='text-[10px] font-medium text-emerald-700 dark:text-emerald-300'>{best ? '★ 最佳匹配' : `匹配度第 ${rank + 1}`}</span>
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
  const { profile, invites, isMine, hasJoined, openPanel } = useTeam()
  const { settings, update } = useSettings()
  const [phase, setPhase] = useState<Phase>('idle')
  const [pick, setPick] = useState<{ r: MatchResult; rank: number; pool: number; n: number } | null>(null)
  // 已经抽到过的邀请，再洗牌时跳过
  const seen = useRef<Set<string>>(new Set())
  // 本次抽卡时算出的完整推荐列表，抽中的那张单独展示，其余按匹配度排在下面
  const [list, setList] = useState<MatchResult[]>([])
  const [more, setMore] = useState(PAGE)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const shuffleAudio = useRef<{ context: AudioContext; buffer: AudioBuffer | null }>(null)

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useEffect(() => () => {
    const sound = shuffleAudio.current
    shuffleAudio.current = null
    if (sound) void sound.context.close().catch(() => {})
  }, [settings.shuffleSound])

  const tagCount = (profile?.interests.length ?? 0) + (profile?.games.length ?? 0)

  if (!profile) return null

  const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms))

  const playShuffle = async () => {
    if (!settings.shuffleSound || typeof AudioContext !== 'function') return
    try {
      const sound = (shuffleAudio.current ??= { context: new AudioContext(), buffer: null })
      const { context } = sound
      if (context.state !== 'running') await context.resume()
      if (shuffleAudio.current !== sound) return
      const cue = context.createBufferSource()
      cue.buffer = (sound.buffer ??= makeShuffleBuffer(context))
      cue.connect(context.destination)
      cue.start()
    } catch {
      // 浏览器拒绝播放时，继续完成抽卡。
    }
  }

  const start = () => {
    if (phase === 'shuffle' || phase === 'deal' || phase === 'reveal') return
    timers.current.forEach(clearTimeout)
    timers.current = []
    const ranked = recommend(profile, invites, Date.now(), (i) => isMine(i) || hasJoined(i))
    const rs = ranked.slice(0, POOL)
    if (!rs.length) {
      toast.error('暂时没有可加入的邀请，稍后再来看看')
      return
    }
    let rank = rs.findIndex((r) => !seen.current.has(r.invite.id))
    if (rank < 0) {
      // 前几名都抽过了，从最高的重新开始
      seen.current.clear()
      rank = 0
    }
    seen.current.add(rs[rank].invite.id)
    setList(ranked)
    setMore(PAGE)
    setPick((p) => ({ r: rs[rank], rank, pool: rs.length, n: (p?.n ?? 0) + 1 }))
    void playShuffle()
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPhase('done')
      return
    }
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function' &&
      window.matchMedia('(pointer: coarse)').matches
    ) {
      try {
        navigator.vibrate([20, 30, 20])
      } catch {
        // 部分内嵌浏览器会拦截触感反馈。
      }
    }
    setPhase('shuffle')
    later(T_SHUFFLE, () => setPhase('deal'))
    later(T_SHUFFLE + T_DEAL, () => setPhase('reveal'))
    later(T_SHUFFLE + T_DEAL + T_FLIP + 400, () => setPhase('done'))
  }

  const busy = phase === 'shuffle' || phase === 'deal' || phase === 'reveal'
  const open = phase === 'reveal' || phase === 'done'
  return (
    <>
      <Card className='zd-anim mx-auto w-full max-w-3xl overflow-hidden'>
        <CardHeader>
          <CardTitle className='flex items-center gap-2'>
            <IconCards className='size-5 text-primary' /> 抽取搭子
          </CardTitle>
          <CardDescription>按你的标签给每张可加入的邀请打分。第一次抽到的是匹配度最高的搭子，再洗牌会换成下一位高匹配的</CardDescription>
        </CardHeader>
        <CardContent className='flex flex-col items-center gap-5'>
          {tagCount === 0 && (
            <p className='w-full rounded-lg border border-dashed bg-secondary p-3 text-sm text-secondary-foreground'>
              你还没有选兴趣和游戏标签，匹配只能参考学校，结果不准。先去 <Link href='/profile' className='font-medium underline'>我的标签</Link> 选几个吧。
            </p>
          )}

          {/* 牌桌 */}
          <div
            className='relative h-[min(80vw,320px)] w-full overflow-hidden rounded-2xl border bg-secondary [perspective:1200px]'
            style={{ '--cw': 'min(30vw, 140px)' } as CSSProperties}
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
            {/* 牌堆：洗牌时左右穿插，抽完后收起 */}
            {(phase === 'idle' || phase === 'shuffle' || phase === 'deal') &&
              Array.from({ length: DECK }, (_, i) => (
                <div
                  key={`d${i}`}
                  className='absolute top-1/2 left-1/2 aspect-[2/3] w-(--cw) transition-opacity duration-300'
                  style={{
                    marginLeft: 'calc(var(--cw) / -2)',
                    marginTop: `calc(var(--cw) * -0.75 - ${i * 0.8}px)`,
                    ['--dir' as string]: i % 2 ? 1 : -1,
                    animation: phase === 'shuffle' ? `zd-riffle ${560 + (i % 4) * 60}ms ease-in-out ${(i % 6) * 70}ms 3` : undefined,
                    opacity: phase === 'deal' ? 0 : 1,
                    zIndex: i,
                  }}
                >
                  <CardBack />
                </div>
              ))}

            {/* 抽出的那一张：从牌堆升起放大，再翻面 */}
            {pick && (phase === 'deal' || phase === 'reveal' || phase === 'done') && (
              <button
                key={pick.n}
                type='button'
                disabled={!open}
                onClick={() => openPanel('invite', pick.r.invite.id)}
                className='absolute top-1/2 left-1/2 z-20 aspect-[2/3] w-(--cw) cursor-pointer transition-transform duration-500 ease-out [transform-style:preserve-3d] disabled:cursor-default'
                style={{
                  marginLeft: 'calc(var(--cw) / -2)',
                  marginTop: 'calc(var(--cw) * -0.75)',
                  transform: phase === 'deal' ? 'translateY(-6px) scale(1.04)' : 'translateY(-10px) scale(1.18)',
                }}
                aria-label={open ? `匹配度第 ${pick.rank + 1}：${pick.r.invite.what}，匹配度 ${pick.r.score}，点开查看详情` : '未翻开的牌'}
              >
                <div
                  className='relative size-full transition-transform [transform-style:preserve-3d]'
                  style={{ transform: open ? 'rotateY(180deg)' : 'rotateY(0deg)', transitionDuration: `${T_FLIP}ms` }}
                >
                  <CardBack glow={phase === 'deal'} />
                  <CardFront r={pick.r} rank={pick.rank} />
                </div>
                {open && (
                  <span aria-hidden className='pointer-events-none absolute inset-0'>
                    {Array.from({ length: 12 }, (_, k) => {
                      const a = (k / 12) * Math.PI * 2
                      return (
                        <span
                          key={k}
                          className='absolute top-1/2 left-1/2 size-1.5 rounded-full bg-emerald-400'
                          style={{ ['--sx' as string]: `${Math.cos(a) * 110}px`, ['--sy' as string]: `${Math.sin(a) * 130}px`, animation: `zd-sparkle 900ms ease-out ${k * 25}ms both` }}
                        />
                      )
                    })}
                  </span>
                )}
              </button>
            )}

            {phase === 'idle' && <p className='absolute inset-x-0 bottom-3 text-center text-xs text-muted-foreground'>点下方按钮洗牌抽卡</p>}
            {phase === 'done' && <p className='absolute inset-x-0 bottom-2 text-center text-[11px] text-muted-foreground'>点牌查看详情</p>}
          </div>

          <div className='flex flex-col items-center gap-1.5'>
            <Button size='lg' onClick={start} disabled={busy} className='min-w-40'>
              <IconSparkles />
              {phase === 'shuffle' ? '洗牌中…' : phase === 'deal' ? '抽牌中…' : phase === 'reveal' ? '翻牌中…' : phase === 'done' ? '再洗一次，换一位' : '洗牌抽卡'}
            </Button>
            <Button
              type='button'
              variant='ghost'
              aria-pressed={settings.shuffleSound}
              onClick={() => update({ shuffleSound: !settings.shuffleSound })}
              className='h-11 text-xs text-muted-foreground aria-pressed:text-primary'
            >
              {settings.shuffleSound ? <IconVolume aria-hidden='true' /> : <IconVolumeOff aria-hidden='true' />}
              洗牌音效
              <span aria-hidden='true'>{settings.shuffleSound ? '开' : '关'}</span>
            </Button>
            {phase === 'done' && pick && (
              <span className='text-[11px] text-muted-foreground'>
                这是你的匹配度第 {pick.rank + 1} 名，共有 {pick.pool} 位高匹配搭子可抽
              </span>
            )}
          </div>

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

      {phase === 'done' && pick && (
        <div className='mx-auto flex w-full max-w-5xl flex-col gap-6'>
          <section className='mx-auto flex w-full max-w-md flex-col gap-2'>
            <h2 className='text-sm font-medium'>本次抽中</h2>
            <InviteCard invite={pick.r.invite} score={pick.r.score} extra={<Breakdown r={pick.r} />} />
          </section>
          {list.length > 1 && (
            <section className='flex flex-col gap-3'>
              <div className='flex items-baseline justify-between gap-2'>
                <h2 className='text-sm font-medium'>为你推荐</h2>
                <span className='text-xs text-muted-foreground'>按匹配度从高到低 · 共 {list.length - 1} 张</span>
              </div>
              <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3'>
                {list
                  .filter((r) => r.invite.id !== pick.r.invite.id)
                  .slice(0, more)
                  .map((r) => (
                    <div key={r.invite.id} className='flex flex-col gap-1'>
                      <span className='text-xs text-muted-foreground'>第 {list.indexOf(r) + 1} 位</span>
                      <InviteCard invite={r.invite} score={r.score} extra={<Breakdown r={r} />} />
                    </div>
                  ))}
              </div>
              {more < list.length - 1 && (
                <Button variant='outline' className='mx-auto' onClick={() => setMore((m) => m + PAGE)}>
                  查看更多
                </Button>
              )}
            </section>
          )}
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
