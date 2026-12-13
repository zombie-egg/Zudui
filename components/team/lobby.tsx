'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
  IconArrowDown, IconArrowRight, IconBook2, IconCar, IconCompass, IconLayoutGrid, IconMapPin, IconSearch,
  IconDoorEnter, IconSparkles, IconToolsKitchen2, IconX,
} from '@tabler/icons-react'

import { BROWSE_CATEGORIES, CATEGORY_UI, matchesInvite } from '@/components/team/categories'
import { Disclaimer } from '@/components/team/disclaimer'
import { Gate, LobbySkeleton } from '@/components/team/gate'
import { InviteCard } from '@/components/team/invite-card'
import { Shell } from '@/components/team/shell'
import { useTeam } from '@/lib/store'
import { inviteStatus } from '@/lib/team'
import { Button } from '@/registry/new-york-v4/ui/button'

const STATUSES = ['全部状态', '招募中', '已满员', '已结束'] as const
const FILTERS = ['全部', ...BROWSE_CATEGORIES, '我的学校'] as const
const PAGE_SIZE = 12

function LobbyHero({ open }: { open: number }) {
  return (
    <section className='lobby-hero' aria-labelledby='lobby-title'>
      <div className='lobby-hero-content'>
        <div className='lobby-hero-title'>
          <h1 id='lobby-title'>发现校园搭子<span>.</span></h1>
          <Link href='/' className='lobby-hall-button'>
            <IconDoorEnter aria-hidden='true' /><span>进入大厅</span><IconArrowRight aria-hidden='true' className='lobby-hall-arrow' />
          </Link>
        </div>
        <p>约饭、自习、周末出发，找个同学一起。</p>
        <div className='lobby-hero-campus'><IconMapPin aria-hidden='true' /> 黎安校际 <span aria-hidden='true'>·</span> {open} 个组队招募中</div>
      </div>
      <div className='campus-route-art' aria-hidden='true'>
        <span className='art-orbit art-orbit-one' /><span className='art-orbit art-orbit-two' />
        <span className='art-orbit art-orbit-three' /><span className='art-orbit art-orbit-four' />
        <span className='art-pin art-pin-read'><IconBook2 /></span>
        <span className='art-pin art-pin-food'><IconToolsKitchen2 /></span>
        <span className='art-pin art-pin-car'><IconCar /></span>
        <IconSparkles className='art-sparkle' />
      </div>
    </section>
  )
}

function Lobby() {
  const { profile, invites } = useTeam()
  const pathname = usePathname()
  const params = useSearchParams()
  const rawFilter = params.get('c')
  const filter = FILTERS.find((f) => f === rawFilter) ?? '全部'
  const rawStatus = params.get('status')
  const status = STATUSES.find((s) => s === rawStatus) ?? '全部状态'
  const [query, setQuery] = useState(params.get('q') ?? '')
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const scope = JSON.stringify([filter, status, terms])
  const [page, setPage] = useState({ scope, count: PAGE_SIZE })
  const count = page.scope === scope ? page.count : PAGE_SIZE
  const sentinel = useRef<HTMLDivElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const list = invites.filter((invite) => {
    if (status !== '全部状态' && inviteStatus(invite) !== status) return false
    if (filter === '我的学校' && invite.school !== profile?.school) return false
    if (filter !== '全部' && filter !== '我的学校' && invite.category !== filter) return false
    return matchesInvite(invite, terms)
  })
  const hasMore = count < list.length

  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasMore || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setPage({ scope, count: count + PAGE_SIZE })
    }, { rootMargin: '160px' })
    io.observe(el)
    return () => io.disconnect()
  }, [hasMore, scope, count])

  function setFilters({ category, state }: { category?: string; state?: string }) {
    const next = new URLSearchParams(window.location.search)
    if (category === '全部') next.delete('c')
    else if (category) next.set('c', category)
    if (state === '全部状态') next.delete('status')
    else if (state) next.set('status', state)
    const suffix = next.toString()
    window.history.replaceState(null, '', suffix ? `${pathname}?${suffix}` : pathname)
  }

  return (
    <>
      <LobbyHero open={invites.filter((i) => inviteStatus(i) === '招募中').length} />
      <section className='lobby-feed' aria-labelledby='feed-title'>
        <div className='lobby-toolbar'>
          <div className='lobby-toolbar-top'>
            <div className='lobby-feed-heading'>
              <h2 id='feed-title'>组队动态</h2>
              <span aria-live='polite'>{list.length} 条邀请</span>
            </div>
            <div className='lobby-tools'>
              <div className='lobby-search'>
                <IconSearch aria-hidden='true' />
                <input ref={searchInput} type='search' aria-label='搜索组队邀请' placeholder='搜索活动、地点或学校' value={query} onChange={(e) => setQuery(e.target.value)} />
                {query && <button type='button' aria-label='清除搜索' onClick={() => { setQuery(''); searchInput.current?.focus() }}><IconX aria-hidden='true' /></button>}
              </div>
              <label className='lobby-status-filter'>
                <span className='sr-only'>邀请状态</span>
                <select value={status} onChange={(e) => setFilters({ state: e.target.value })}>
                  {STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
                <IconArrowDown aria-hidden='true' />
              </label>
            </div>
          </div>
          <div className='lobby-categories' aria-label='按活动分类' role='group'>
            {FILTERS.map((f) => {
              const ui = f === '全部' || f === '我的学校' ? null : CATEGORY_UI[f]
              const Icon = ui?.icon ?? (f === '全部' ? IconLayoutGrid : IconMapPin)
              return <button key={f} type='button' aria-pressed={f === filter} onClick={() => setFilters({ category: f })}>
                <Icon aria-hidden='true' />{ui?.label ?? f}
              </button>
            })}
          </div>
        </div>
        {list.length > 0 ? (
          <>
            <div className='lobby-grid'>
              {list.slice(0, count).map((invite) => <InviteCard key={invite.id} invite={invite} />)}
            </div>
            {hasMore && <div ref={sentinel} className='lobby-more'>
              <Button variant='outline' onClick={() => setPage({ scope, count: count + PAGE_SIZE })}>查看更多邀请</Button>
            </div>}
          </>
        ) : (
          <div className='lobby-empty'>
            <span><IconCompass aria-hidden='true' /></span>
            <h3>{query ? '没有找到符合的邀请' : '这里暂时没有邀请'}</h3>
            <p>{query ? '试试更短的关键词，或放宽状态和分类。' : '切换分类看看，或发布你的组队计划。'}</p>
            {filter !== '全部' || status !== '全部状态' || query
              ? <Button variant='outline' onClick={() => { setQuery(''); setFilters({ category: '全部', state: '全部状态' }) }}>清除筛选</Button>
              : <Button asChild><Link href='/publish'>发起组队</Link></Button>}
          </div>
        )}
      </section>
      <Disclaimer />
    </>
  )
}

export function LobbyPage({ path }: { path: '/' | '/lobby' }) {
  return (
    <Shell title='组队大厅'>
      <Gate>
        <Suspense fallback={<LobbySkeleton />}>
          <Lobby key={path} />
        </Suspense>
      </Gate>
    </Shell>
  )
}
