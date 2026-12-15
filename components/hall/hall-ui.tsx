'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  IconMap, IconBell, IconChartBar, IconFolder, IconHandFinger, IconList, IconLogout, IconMessageCircle, IconPlus,
  IconShirt, IconSparkles, IconUserCircle, IconUsers,
} from '@tabler/icons-react'

import { InviteCard } from '@/components/team/invite-card'
import { InviteForm } from '@/components/team/invite-form'
import { aid } from '@/lib/actions'
import { logout } from '@/lib/auth'
import type { HallPlayer } from '@/lib/figure'
import { ALL_PLACES, atSite, meetingPoint, type Zone, type ZoneId } from '@/lib/hall-zones'
import { recommend } from '@/lib/match'
import { PROFILE_REQUIREMENTS, publishingRequirement } from '@/lib/onboarding'
import { useTeam } from '@/lib/store'
import { inviteStatus } from '@/lib/team'
import { Avatar, AvatarFallback, AvatarImage } from '@/registry/new-york-v4/ui/avatar'
import { Badge } from '@/registry/new-york-v4/ui/badge'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/registry/new-york-v4/ui/sheet'
import { FigureEditor } from './figure-editor'

// 顶部：组队大厅 / 一键匹配 / 发起组队 + 个人头像，下面一行是场所传送栏
export function HallTop({ zone, online, total, onPublish, onMe, onMap, onTeleport }: {
  zone: ZoneId | null
  online: number
  total: number
  onPublish: () => void
  onMe: () => void
  onMap: () => void
  onTeleport: (id: ZoneId) => void
}) {
  const { profile, userName, unread, unreadMessages } = useTeam()
  const badge = unread + unreadMessages
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = strip.current
    const active = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (row && active) {
      // Keep the selected stop centered without scrolling the entire stage.
      const offset = active.getBoundingClientRect().left - row.getBoundingClientRect().left
      row.scrollLeft += offset + (active.offsetWidth - row.clientWidth) / 2
    }
  }, [zone])
  return (
    <header className='hall-top'>
      <div className='hall-top-row'>
        <nav className='hall-tabs' aria-label='主导航'>
          <button type='button' aria-current='page' onClick={onMap}><IconMap aria-hidden='true' />全图俯览</button>
          <Link href='/match'><IconSparkles aria-hidden='true' />一键匹配</Link>
          <button type='button' onClick={onPublish}><IconPlus aria-hidden='true' />发起组队</button>
        </nav>
        <button type='button' className='hall-me' onClick={onMe} aria-label={badge ? `我的设置，${badge} 条未读` : '我的设置'}>
          <Avatar className='size-10'>
            {profile?.avatar && <AvatarImage src={profile.avatar} alt='' />}
            <AvatarFallback>{userName.slice(0, 1)}</AvatarFallback>
          </Avatar>
          {badge > 0 && <span className='hall-me-dot' aria-hidden='true'>{badge > 99 ? '99+' : badge}</span>}
        </button>
      </div>
      <div ref={strip} className='hall-places' role='group' aria-label='传送到场所'>
        {ALL_PLACES.map((p) => (
          <button key={p.id} type='button' aria-pressed={zone === p.id} onClick={() => onTeleport(p.id)}>
            {p.place} · {p.short}
          </button>
        ))}
      </div>
      <div className='hall-online'><IconUsers aria-hidden='true' />在线 {online} · 共 {total} 位同学</div>
    </header>
  )
}

// 走进某个场所时底部弹出的小卡片：看看这里的组队，或者直接在这里发起
export function ZoneBanner({ zone, onList, onPublish }: { zone: ZoneId | null; onList: () => void; onPublish: () => void }) {
  const { invites } = useTeam()
  const z = ALL_PLACES.find((x) => x.id === zone)
  if (!z) return null
  const open = invites.filter((i) => atSite(i, z) && inviteStatus(i) === '招募中').length
  return (
    <div className='hall-zone-banner' key={z.id}>
      <div className='hall-zone-title'><span aria-hidden='true'>{z.emoji}</span><div><b>{z.place}</b><small>{z.short} · {open} 个组队招募中</small></div></div>
      <div className='hall-zone-actions'>
        <button type='button' onClick={onList}><IconList aria-hidden='true' />看组队</button>
        <button type='button' data-primary='true' onClick={onPublish}><IconPlus aria-hidden='true' />在这发起</button>
      </div>
    </div>
  )
}

export function ZoneInvitesSheet({ zone, onClose, onPublish }: { zone: ZoneId | null; onClose: () => void; onPublish: () => void }) {
  const { invites, profile, now, isMine, hasJoined } = useTeam()
  const z = ALL_PLACES.find((x) => x.id === zone)
  const local = z ? invites.filter(i => atSite(i, z)) : []
  const skip = (i: (typeof invites)[number]) => isMine(i) || hasJoined(i)
  const ranked = profile ? recommend(profile, local, now, skip) : []
  const scores = new Map(ranked.map(r => [r.invite.id, r.score]))
  const related = z && profile ? recommend(profile, invites.filter(i => i.category === z.category && !meetingPoint(i)), now, skip).slice(0, 3) : []
  const list = local.sort((a, b) => (scores.get(b.id) ?? -1) - (scores.get(a.id) ?? -1) || Number(inviteStatus(a) !== '招募中') - Number(inviteStatus(b) !== '招募中') || b.createdAt - a.createdAt)
  return (
    <Sheet open={!!z} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side='bottom' className='hall-sheet hall-invites-sheet'>
        {z && <>
          <SheetHeader>
            <SheetTitle>{z.place} · {z.short}</SheetTitle>
            <SheetDescription>{list.length ? `这里有 ${list.length} 个组队邀请，优先显示与你匹配的招募` : '这里还没有组队，来发起第一个吧'}</SheetDescription>
          </SheetHeader>
          <div className='hall-invite-list'>
            {list.map((i) => <InviteCard key={i.id} invite={i} score={scores.get(i.id)} />)}
          </div>
          {related.length > 0 && <>
            <h3 className='px-4 text-sm font-bold'>同类推荐 · 集合地点请看卡片</h3>
            <div className='hall-invite-list'>
              {related.map(({ invite, score }) => <InviteCard key={invite.id} invite={invite} score={score} />)}
            </div>
          </>}
          <div className='hall-sheet-actions'>
            <Button onClick={onPublish}><IconPlus />在{z.place}发起组队</Button>
          </div>
        </>}
      </SheetContent>
    </Sheet>
  )
}

export function usePublish() {
  const { profile } = useTeam()
  const router = useRouter()
  const [site, setSite] = useState<Zone | null>(null)
  return {
    site,
    open(c: Zone) {
      const need = publishingRequirement(profile)
      if (need) router.push(PROFILE_REQUIREMENTS[need].path)
      else setSite(c)
    },
    close: () => setSite(null),
  }
}

export function PublishSheet({ site, onClose }: { site: Zone | null; onClose: () => void }) {
  return (
    <Sheet open={!!site} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side='bottom' className='campus-publish-sheet'>
        <SheetHeader>
          <SheetTitle>发起组队</SheetTitle>
          <SheetDescription>写下想约的事，同学们会在大厅对应的场所里看到。</SheetDescription>
        </SheetHeader>
        {site && <InviteForm key={site.id} compact defaultCategory={site.category} defaultPlace={site.place} onPublished={onClose} />}
      </SheetContent>
    </Sheet>
  )
}

// 头像进入的「我的」设置：形象搭配 + 常用入口
export function MeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter()
  const { profile, userName, openPanel, unread, unreadMessages } = useTeam()
  const go = (fn: () => void) => () => { onClose(); fn() }
  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side='right' className='hall-me-sheet'>
        <SheetHeader>
          <div className='flex items-center gap-3'>
            <Avatar className='size-12'>
              {profile?.avatar && <AvatarImage src={profile.avatar} alt='' />}
              <AvatarFallback>{userName.slice(0, 1)}</AvatarFallback>
            </Avatar>
            <div className='min-w-0'>
              <SheetTitle className='truncate'>{userName}</SheetTitle>
              <SheetDescription>{profile?.school || '未填写院校'}</SheetDescription>
            </div>
          </div>
        </SheetHeader>
        <div className='hall-me-body'>
          <h3><IconShirt aria-hidden='true' />形象搭配</h3>
          {open && <FigureEditor compact />}
          <h3><IconUserCircle aria-hidden='true' />我的</h3>
          <div className='hall-me-links'>
            <button type='button' onClick={go(() => openPanel('messages'))}><IconMessageCircle />私信{unreadMessages > 0 && <i>{unreadMessages}</i>}</button>
            <button type='button' onClick={go(() => openPanel('notices'))}><IconBell />通知{unread > 0 && <i>{unread}</i>}</button>
            <button type='button' onClick={go(() => openPanel('mine'))}><IconFolder />我的组队</button>
            <Link href='/profile'><IconUserCircle />个人资料与标签</Link>
            <Link href='/lobby'><IconList />组队列表</Link>
            <Link href='/dashboard'><IconChartBar />数据看板</Link>
            <button type='button' onClick={go(() => openPanel('accounts'))}><IconUsers />切换账号</button>
            <button type='button' onClick={async () => { await logout(); router.replace('/login'); router.refresh() }}><IconLogout />退出登录</button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function PlayerSheet({ player, zone, onClose, onGreet, onDressUp }: { player: HallPlayer | null; zone: ZoneId | null; onClose: () => void; onGreet: (p: HallPlayer) => void; onDressUp: () => void }) {
  const { openPanel, userId, invites } = useTeam()
  const p = player
  // 在某个场所里点人：先看 ta 在这个板块发的组队；在广场等公共区域则列出 ta 的全部组队
  const z = ALL_PLACES.find((x) => x.id === zone)
  const posts = p
    ? invites
      .filter((i) => aid(i) === p.id && (!z || z.id === 'plaza' || atSite(i, z)))
      .sort((a, b) => Number(inviteStatus(a) !== '招募中') - Number(inviteStatus(b) !== '招募中') || b.createdAt - a.createdAt)
    : []
  const rows: [string, string[]][] = p ? [
    ['基本', [p.grade, p.major, p.gender, p.mbti, p.zodiac].filter(Boolean) as string[]],
    ['标签', p.tags],
  ] : []
  return (
    <Sheet open={!!p} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side='bottom' className='hall-sheet'>
        {p && <>
          <SheetHeader>
            <div className='flex items-center gap-3'>
              <Avatar className='size-14'>
                {p.avatar && <AvatarImage src={p.avatar} alt='' />}
                <AvatarFallback>{p.name.slice(0, 1)}</AvatarFallback>
              </Avatar>
              <div className='min-w-0'>
                <SheetTitle className='truncate'>{p.name}{p.id === userId && '（我）'}</SheetTitle>
                <SheetDescription>
                  {p.school} · <span className={p.online ? 'text-emerald-700' : ''}>{p.online ? '在大厅' : '离线'}</span>
                  {!p.figure && ' · 还没有设置形象'}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>
          <div className='grid gap-3 px-4'>
            {rows.map(([k, v]) => v.length > 0 && (
              <div key={k} className='grid gap-1.5'>
                <span className='text-xs text-muted-foreground'>{k}</span>
                <div className='flex flex-wrap gap-1.5'>{v.map((t) => <Badge key={t} variant='secondary'>{t}</Badge>)}</div>
              </div>
            ))}
            <div className='grid gap-1.5'>
              <span className='text-xs text-muted-foreground'>
                {z && z.id !== 'plaza' ? `${p.id === userId ? '我' : 'ta'}在${z.place}发起的组队` : `${p.id === userId ? '我' : 'ta'}发起的组队`}
                {posts.length > 0 && ` · ${posts.length} 个`}
              </span>
              {posts.length > 0
                ? <div className='hall-player-posts'>{posts.map((i) => <InviteCard key={i.id} invite={i} />)}</div>
                : <p className='text-sm text-muted-foreground'>{z ? `ta 还没有在${z.place}发起组队` : 'ta 还没有发起组队'}</p>}
            </div>
          </div>
          <div className='hall-sheet-actions'>
            {p.id === userId ? (
              <Button onClick={() => { onClose(); onDressUp() }}><IconShirt />装扮我的形象</Button>
            ) : <>
              <Button variant='outline' onClick={() => onGreet(p)}><IconHandFinger />打招呼</Button>
              <Button onClick={() => { onClose(); openPanel('messages', p.id) }}><IconMessageCircle />私信交友</Button>
            </>}
          </div>
        </>}
      </SheetContent>
    </Sheet>
  )
}
