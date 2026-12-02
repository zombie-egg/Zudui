'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

import { Gate } from '@/components/team/gate'
import { InviteCard } from '@/components/team/invite-card'
import { Shell } from '@/components/team/shell'
import { DIM_LABEL, WEIGHTS, recommend, type Dim, type MatchResult } from '@/lib/match'
import { useTeam } from '@/lib/store'
import { CATEGORIES, type Category } from '@/lib/team'
import { Badge } from '@/registry/new-york-v4/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/registry/new-york-v4/ui/card'

const SPIN_MS = 3800
const SEG = 360 / CATEGORIES.length
// 转盘扇区配色：与登录页同一套暖色，深浅交替便于区分
const COLORS = ['#f97316', '#fed7aa', '#fb923c', '#ffedd5', '#ea580c', '#fdba74', '#c2410c']
const TEXT = ['#fff', '#9a3412', '#fff', '#9a3412', '#fff', '#7c2d12', '#fff']
const DIMS = Object.keys(WEIGHTS) as Dim[]
const DIM_COLOR: Record<Dim, string> = {
  interests: 'bg-orange-500',
  language: 'bg-amber-400',
  requirement: 'bg-rose-400',
  games: 'bg-violet-400',
  background: 'bg-sky-400',
  mbti: 'bg-emerald-400',
  fresh: 'bg-neutral-300',
}

// 每个分类取前 3 名匹配度的平均值，最高的分类就是转盘要停的位置
function bestCategory(rs: MatchResult[]): Category | null {
  let best: Category | null = null
  let top = -1
  for (const c of CATEGORIES) {
    const s = rs.filter((r) => r.invite.category === c).slice(0, 3)
    if (!s.length) continue
    const avg = s.reduce((a, r) => a + r.score, 0) / s.length
    if (avg > top) {
      top = avg
      best = c
    }
  }
  return best
}

const polar = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180
  return [100 + r * Math.cos(a), 100 + r * Math.sin(a)]
}

function Wheel({ angle, spinning, onSpin, label }: { angle: number; spinning: boolean; onSpin: () => void; label: string }) {
  return (
    <div className='relative size-72 sm:size-80'>
      <div className='absolute inset-0 rounded-full bg-gradient-to-br from-orange-200 to-orange-400 p-2 shadow-lg shadow-orange-200/60 dark:shadow-none'>
        <svg
          viewBox='0 0 200 200'
          className='size-full rounded-full'
          style={{
            transform: `rotate(${angle}deg)`,
            transition: spinning ? `transform ${SPIN_MS}ms cubic-bezier(0.12, 0.7, 0.12, 1)` : 'none',
          }}
        >
          {CATEGORIES.map((c, i) => {
            const [x1, y1] = polar(i * SEG, 100)
            const [x2, y2] = polar((i + 1) * SEG, 100)
            const mid = (i + 0.5) * SEG
            const [tx, ty] = polar(mid, 64)
            return (
              <g key={c}>
                <path d={`M100 100 L${x1} ${y1} A100 100 0 0 1 ${x2} ${y2} Z`} fill={COLORS[i % COLORS.length]} stroke='#fff' strokeWidth='1' />
                <text
                  x={tx}
                  y={ty}
                  fill={TEXT[i % TEXT.length]}
                  fontSize='11'
                  fontWeight='600'
                  textAnchor='middle'
                  dominantBaseline='middle'
                  transform={`rotate(${mid} ${tx} ${ty})`}
                >
                  {c.replace('搭子', '')}
                </text>
              </g>
            )
          })}
          {/* 外圈小灯 */}
          {Array.from({ length: CATEGORIES.length * 2 }, (_, i) => {
            const [x, y] = polar(i * (SEG / 2), 95)
            return <circle key={i} cx={x} cy={y} r='1.8' fill='#fff' opacity={i % 2 ? 0.6 : 1} />
          })}
        </svg>
      </div>
      {/* 指针 */}
      <div className='absolute -top-1 left-1/2 z-10 -translate-x-1/2 drop-shadow'>
        <div className='h-0 w-0 border-x-[12px] border-t-[22px] border-x-transparent border-t-orange-700' />
      </div>
      <button
        type='button'
        onClick={onSpin}
        disabled={spinning}
        className='absolute top-1/2 left-1/2 z-10 flex size-20 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-4 border-white bg-orange-600 text-white shadow-md transition hover:scale-105 disabled:cursor-wait disabled:hover:scale-100'
      >
        <span className='text-base font-bold'>{spinning ? '匹配中' : label}</span>
      </button>
    </div>
  )
}

function Breakdown({ r }: { r: MatchResult }) {
  return (
    <div className='flex flex-col gap-1.5 rounded-md bg-muted/60 p-2'>
      <div className='flex h-1.5 w-full overflow-hidden rounded-full bg-background'>
        {DIMS.map((d) => (
          <div key={d} className={DIM_COLOR[d]} style={{ width: `${WEIGHTS[d] * Math.min(1, r.parts[d])}%` }} title={`${DIM_LABEL[d]} ${Math.round(WEIGHTS[d] * Math.min(1, r.parts[d]))} 分`} />
        ))}
      </div>
      <p className='line-clamp-2 text-[11px] text-muted-foreground'>{r.reasons.length ? r.reasons.join(' · ') : '标签重合较少，可以先私信聊聊'}</p>
    </div>
  )
}

function Match() {
  const { profile, invites, report, isMine, hasJoined } = useTeam()
  const [spinning, setSpinning] = useState(false)
  const [angle, setAngle] = useState(0)
  const [now, setNow] = useState(0)
  const [landed, setLanded] = useState<Category | null>(null)
  const [view, setView] = useState<string>('landed')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const results = useMemo(
    () => (profile && now ? recommend(profile, invites, now, (i) => isMine(i) || hasJoined(i)) : []),
    [profile, invites, now, isMine, hasJoined],
  )

  if (!profile) return null

  const start = () => {
    if (spinning) return
    const t = Date.now()
    const rs = recommend(profile, invites, t, (i) => isMine(i) || hasJoined(i))
    const best = bestCategory(rs)
    if (!best) {
      toast.error('暂时没有可加入的邀请，稍后再来看看')
      return
    }
    // 让目标分类的扇区中心停在顶部指针下，加一点随机偏移显得自然
    const idx = CATEGORIES.indexOf(best)
    const jitter = (Math.random() - 0.5) * SEG * 0.6
    const target = (360 - (idx + 0.5) * SEG + jitter + 360) % 360
    setLanded(null)
    setSpinning(true)
    setNow(t)
    setAngle((a) => a - (a % 360) + 360 * 6 + target)
    timer.current = setTimeout(() => {
      setSpinning(false)
      setLanded(best)
      setView('landed')
    }, SPIN_MS)
  }

  const list = view === 'landed' && landed ? results.filter((r) => r.invite.category === landed) : results
  const onReport = (id: string) => {
    const author = report(id)
    if (author) toast.success(`已举报，${author} 已被封禁，其邀请已下架`)
  }

  return (
    <>
      <Card className='mx-auto w-full max-w-3xl overflow-hidden'>
        <CardHeader>
          <CardTitle>一键匹配</CardTitle>
          <CardDescription>按你的标签给每张可加入的邀请打分，转盘会停在和你最契合的搭子类型上</CardDescription>
        </CardHeader>
        <CardContent className='grid items-center gap-8 md:grid-cols-[auto_1fr]'>
          <div className='flex justify-center'>
            <Wheel angle={angle} spinning={spinning} onSpin={start} label={landed ? '再转' : '开始'} />
          </div>
          <div className='flex flex-col gap-4'>
            {landed && !spinning ? (
              <div className='rounded-lg border border-orange-200 bg-orange-50 p-3 dark:border-orange-900 dark:bg-orange-950/40'>
                <p className='text-xs text-muted-foreground'>和你最契合的是</p>
                <p className='text-xl font-bold text-orange-600 dark:text-orange-400'>{landed}</p>
                <p className='mt-1 text-xs text-muted-foreground'>
                  该类前 3 名平均匹配度 {Math.round(results.filter((r) => r.invite.category === landed).slice(0, 3).reduce((a, r, _, arr) => a + r.score / arr.length, 0))}%
                </p>
              </div>
            ) : (
              <p className='text-sm text-muted-foreground'>点击转盘中心开始匹配</p>
            )}
            <div className='flex flex-col gap-2'>
              <p className='text-xs font-medium'>匹配度怎么算（满分 100）</p>
              {DIMS.map((d) => (
                <div key={d} className='flex items-center gap-2 text-xs'>
                  <span className={`size-2 rounded-full ${DIM_COLOR[d]}`} />
                  <span className='w-16 text-muted-foreground'>{DIM_LABEL[d]}</span>
                  <div className='h-1.5 flex-1 overflow-hidden rounded-full bg-muted'>
                    <div className={`h-full ${DIM_COLOR[d]}`} style={{ width: `${(WEIGHTS[d] / 30) * 100}%` }} />
                  </div>
                  <span className='w-6 text-right tabular-nums'>{WEIGHTS[d]}</span>
                </div>
              ))}
              <p className='text-[11px] text-muted-foreground'>只推荐还在招募、你还没加入的邀请；已满员或已结束的不参与排序</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {landed && !spinning && (
        <div className='mx-auto flex w-full max-w-5xl flex-col gap-3'>
          <div className='flex flex-wrap items-center gap-2'>
            <button type='button' onClick={() => setView('landed')}>
              <Badge variant={view === 'landed' ? 'selected' : 'outline'}>{landed}</Badge>
            </button>
            <button type='button' onClick={() => setView('all')}>
              <Badge variant={view === 'all' ? 'selected' : 'outline'}>全部推荐</Badge>
            </button>
            <span className='ml-auto text-xs text-muted-foreground'>按匹配度从高到低 · 共 {list.length} 张</span>
          </div>
          <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3'>
            {list.map((r, i) => (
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
