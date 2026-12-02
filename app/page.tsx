'use client'

import { useState } from 'react'
import { IconAlertTriangle, IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { toast } from 'sonner'

import { Gate } from '@/components/team/gate'
import { InviteCard } from '@/components/team/invite-card'
import { InviteForm } from '@/components/team/invite-form'
import { Shell } from '@/components/team/shell'
import { useTeam } from '@/lib/store'
import { CATEGORIES, DISCLAIMER } from '@/lib/team'
import { Badge } from '@/registry/new-york-v4/ui/badge'
import { Button } from '@/registry/new-york-v4/ui/button'

const FILTERS = ['全部', '语言搭子', '考研搭子', '我的学校', ...CATEGORIES.filter((c) => c !== '语言搭子' && c !== '考研搭子')]

function Lobby() {
  const { profile, invites, report } = useTeam()
  const [filter, setFilter] = useState('全部')
  const [index, setIndex] = useState(0)
  const [dx, setDx] = useState(0)
  const [startX, setStartX] = useState<number | null>(null)

  const list = invites.filter((i) => {
    if (filter === '全部') return true
    if (filter === '我的学校') return i.school === profile?.school
    return i.category === filter
  })
  const total = list.length
  const cur = total ? list[Math.min(index, total - 1)] : null
  const pos = total ? Math.min(index, total - 1) : 0

  const go = (d: number) => {
    if (!total) return
    setIndex((pos + d + total) % total)
  }
  const pick = (f: string) => {
    setFilter(f)
    setIndex(0)
  }
  const onUp = () => {
    if (startX !== null) {
      if (dx < -80) go(1)
      else if (dx > 80) go(-1)
    }
    setStartX(null)
    setDx(0)
  }
  const onReport = (id: string) => {
    const author = report(id)
    if (author) toast.success(`已举报，${author} 已被封禁，其邀请已下架`)
  }

  return (
    <>
      <div className='flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm'>
        <IconAlertTriangle className='mt-0.5 size-4 shrink-0 text-primary' />
        <p>{DISCLAIMER}</p>
      </div>

      <div className='flex flex-wrap gap-2'>
        {FILTERS.map((f) => (
          <button key={f} type='button' onClick={() => pick(f)}>
            <Badge variant={filter === f ? 'default' : 'outline'}>{f}</Badge>
          </button>
        ))}
      </div>

      <div className='mx-auto flex w-full max-w-2xl flex-col gap-4'>
        {cur ? (
          <>
            <div
              className='touch-pan-y select-none transition-transform'
              style={{ transform: `translateX(${dx}px) rotate(${dx / 40}deg)`, transitionDuration: startX === null ? '200ms' : '0ms' }}
              onPointerDown={(e) => setStartX(e.clientX)}
              onPointerMove={(e) => startX !== null && setDx(e.clientX - startX)}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            >
              <InviteCard key={cur.id} invite={cur} onReport={onReport} />
            </div>
            <div className='flex items-center justify-between'>
              <Button variant='outline' size='icon' onClick={() => go(-1)}>
                <IconChevronLeft />
                <span className='sr-only'>上一张</span>
              </Button>
              <span className='text-sm text-muted-foreground'>
                {pos + 1} / {total} · 左右划动换一张
              </span>
              <Button variant='outline' size='icon' onClick={() => go(1)}>
                <IconChevronRight />
                <span className='sr-only'>下一张</span>
              </Button>
            </div>
          </>
        ) : (
          <p className='py-12 text-center text-sm text-muted-foreground'>这个分类下还没有邀请，来发布第一张吧</p>
        )}
      </div>

      <div className='mx-auto w-full max-w-2xl'>
        <InviteForm onPublished={() => pick('全部')} />
      </div>
    </>
  )
}

export default function Page() {
  return (
    <Shell title='组队大厅'>
      <Gate>
        <Lobby />
      </Gate>
    </Shell>
  )
}
