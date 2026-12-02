'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'

import { Disclaimer } from '@/components/team/disclaimer'
import { Gate } from '@/components/team/gate'
import { InviteCard } from '@/components/team/invite-card'
import { Shell } from '@/components/team/shell'
import { useTeam } from '@/lib/store'
import { CATEGORIES } from '@/lib/team'
import { Badge } from '@/registry/new-york-v4/ui/badge'
import { Button } from '@/registry/new-york-v4/ui/button'

const FILTERS = ['全部', '语言搭子', '考研搭子', '我的学校', ...CATEGORIES.filter((c) => c !== '语言搭子' && c !== '考研搭子')]
const PAGE = 12

function Lobby() {
  const { profile, invites, report } = useTeam()
  const router = useRouter()
  const params = useSearchParams()
  const c = params.get('c') ?? '全部'
  const filter = FILTERS.includes(c) ? c : '全部'
  // 分页数按分类记录，换分类时自然回到第一页
  const [page, setPage] = useState({ f: filter, n: PAGE })
  const count = page.f === filter ? page.n : PAGE
  const sentinel = useRef<HTMLDivElement>(null)

  const list = invites.filter((i) => {
    if (filter === '全部') return true
    if (filter === '我的学校') return i.school === profile?.school
    return i.category === filter
  })
  const shown = list.slice(0, count)
  const hasMore = shown.length < list.length

  // 滑到底部自动加载下一批
  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasMore) return
    const io = new IntersectionObserver((es) => es[0]?.isIntersecting && setPage({ f: filter, n: count + PAGE }), { rootMargin: '200px' })
    io.observe(el)
    return () => io.disconnect()
  }, [hasMore, filter, count])

  const pick = (f: string) => router.replace(f === '全部' ? '/lobby' : `/lobby?c=${encodeURIComponent(f)}`, { scroll: false })
  const onReport = (id: string) => {
    const author = report(id)
    if (author) toast.success(`已举报，${author} 已被封禁，其邀请已下架`)
  }

  return (
    <>
      <Disclaimer />
      <div className='flex flex-wrap gap-2'>
        {FILTERS.map((f) => (
          <button key={f} type='button' onClick={() => pick(f)}>
            <Badge variant={filter === f ? 'selected' : 'outline'}>{f}</Badge>
          </button>
        ))}
        <span className='ml-auto self-center text-xs text-muted-foreground'>共 {list.length} 张</span>
      </div>
      {list.length ? (
        <>
          <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3'>
            {shown.map((i) => (
              <InviteCard key={i.id} invite={i} onReport={onReport} />
            ))}
          </div>
          <div ref={sentinel} className='py-2 text-center text-xs text-muted-foreground'>
            {hasMore ? '加载中…' : '已经到底了'}
          </div>
        </>
      ) : (
        <div className='flex flex-col items-center gap-3 py-12 text-sm text-muted-foreground'>
          这个分类下还没有邀请，来发布第一张吧
          <Button asChild size='sm'>
            <Link href='/publish'>发布邀请</Link>
          </Button>
        </div>
      )}
    </>
  )
}

export default function Page() {
  return (
    <Shell title='邀请卡片'>
      <Gate>
        <Suspense fallback={null}>
          <Lobby />
        </Suspense>
      </Gate>
    </Shell>
  )
}
