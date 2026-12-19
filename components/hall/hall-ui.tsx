'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  IconBallBasketball, IconBell, IconChartBar, IconCompass, IconFolder, IconHandFinger, IconList, IconMap, IconLogout, IconMessageCircle, IconPlus,
  IconShirt, IconSparkles, IconSwords, IconUserCircle, IconUsers,
} from '@tabler/icons-react'

import { InviteCard } from '@/components/team/invite-card'
import { InviteForm } from '@/components/team/invite-form'
import { aid } from '@/lib/actions'
import { logout } from '@/lib/auth'
import type { HallPlayer } from '@/lib/figure'
import { ALL_PLACES, ZONES, type ZoneId } from '@/lib/hall-zones'
import { PROFILE_REQUIREMENTS, publishingRequirement } from '@/lib/onboarding'
import { atPlace, type Place } from '@/lib/meeting-places'
import { useTeam } from '@/lib/store'
import { inviteStatus, type Category } from '@/lib/team'
import { Avatar, AvatarFallback, AvatarImage } from '@/registry/new-york-v4/ui/avatar'
import { Badge } from '@/registry/new-york-v4/ui/badge'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/registry/new-york-v4/ui/sheet'
import { FigureEditor } from './figure-editor'

// 顶部：组队大厅 / 一键匹配 / 发起组队 + 个人头像，下面一行是场所传送栏
export function HallTop({ meeting, zone, online, total, onPublish, onMe, onTeleport, onGuide, guideReady, onBasketball, minimap }: {
  minimap: ReactNode
  meeting: Place | null
  zone: ZoneId | null
  online: number
  total: number
  onPublish: () => void
  onMe: () => void
  onTeleport: (id: ZoneId) => void
  onGuide: () => void
  guideReady: boolean
  onBasketball?: () => void
}) {
  const { profile, userName, unread, unreadMessages } = useTeam()
  const badge = unread + unreadMessages
  return (
    <header className='hall-top' data-minimap={!!minimap}>
      <div className='hall-top-row'>
        <nav className='hall-tabs' aria-label='主导航'>
          {meeting ? <button type='button' aria-current='page' onClick={() => onTeleport('plaza')}><IconCompass aria-hidden='true' />返回大厅</button>
            : <span aria-current='page'><IconCompass aria-hidden='true' />组队大厅</span>}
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
      <div className='hall-activity-links'>
        <button type='button' className='hall-guide-link' disabled={!guideReady} onClick={onGuide}>
          <IconMap aria-hidden='true' />云游黎安
        </button>
        {onBasketball && <button type='button' className='hall-guide-link hall-basketball-link' onClick={onBasketball}>
          <IconBallBasketball aria-hidden='true' />打篮球
        </button>}
      </div>
      {minimap}
      <div className='hall-places' role='group' aria-label='传送到场所'>
        {ALL_PLACES.map((p) => (
          <button key={p.id} type='button' aria-pressed={zone === p.id} onClick={() => onTeleport(p.id)}>
            <span aria-hidden='true'>{p.emoji}</span>{p.short}
          </button>
        ))}
      </div>
      <div className='hall-online'><IconUsers aria-hidden='true' />{meeting ? meeting.title + ' · 含我 ' + total + ' 人' : '在线 ' + online + ' · 共 ' + total + ' 位同学'}</div>
    </header>
  )
}

// 走进某个场所时底部弹出的小卡片：看看这里的组队，或者直接在这里发起
export function ZoneBanner({ meeting, zone, onList, onPublish }: { meeting: Place | null; zone: ZoneId | null; onList: () => void; onPublish: () => void }) {
  const { invites } = useTeam()
  const z = ZONES.find((x) => x.id === zone)
  if (!z) return null
  const open = invites.filter((i) => (meeting ? atPlace(i, meeting) : i.category === z.id) && inviteStatus(i) === '招募中').length
  return (
    <div className='hall-zone-banner' key={z.id}>
      <div className='hall-zone-title'><span aria-hidden='true'>{z.emoji}</span><div><b>{meeting?.title ?? z.place}</b><small>{meeting ? '同地点' : z.short + '板块'} · {open} 个组队招募中</small></div></div>
      <div className='hall-zone-actions'>
        <button type='button' onClick={onList}><IconList aria-hidden='true' />看组队</button>
        <button type='button' data-primary='true' onClick={onPublish}><IconPlus aria-hidden='true' />在这发起</button>
      </div>
    </div>
  )
}

export function ZoneInvitesSheet({ meeting, zone, onClose, onPublish }: { meeting: Place | null; zone: ZoneId | null; onClose: () => void; onPublish: () => void }) {
  const { invites } = useTeam()
  const z = ZONES.find((x) => x.id === zone)
  const list = z ? invites.filter((i) => meeting ? atPlace(i, meeting) : i.category === z.id).sort((a, b) => Number(inviteStatus(a) !== '招募中') - Number(inviteStatus(b) !== '招募中') || b.createdAt - a.createdAt) : []
  return (
    <Sheet open={!!z} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side='bottom' className='hall-sheet hall-invites-sheet'>
        {z && <>
          <SheetHeader>
            <SheetTitle>{z.emoji} {meeting?.title ?? z.place} · {meeting ? '碰面组队' : z.short}</SheetTitle>
            <SheetDescription>{list.length ? `这里有 ${list.length} 个组队邀请` : '这里还没有组队，来发起第一个吧'}</SheetDescription>
          </SheetHeader>
          <div className='hall-invite-list'>
            {list.map((i) => <InviteCard key={i.id} invite={i} />)}
          </div>
          <div className='hall-sheet-actions'>
            <Button onClick={onPublish}><IconPlus />在{meeting?.title ?? z.place}发起组队</Button>
          </div>
        </>}
      </SheetContent>
    </Sheet>
  )
}

export const AGENT_URL = 'https://hiagent.yiban.cn/product/llm/chat/dbo4b67s33796vvrporg'

// 广场中心石墩：智能体入口
export function AgentSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side='bottom' className='hall-sheet'>
        <SheetHeader>
          <SheetTitle>🤖 校园智能体</SheetTitle>
          <SheetDescription>模型更新中，敬请期待</SheetDescription>
        </SheetHeader>
        <div className='hall-sheet-actions'>
          <Button asChild>
            <a href={AGENT_URL} target='_blank' rel='noopener noreferrer' onClick={onClose}>打开智能体</a>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function usePublish() {
  const { profile } = useTeam()
  const router = useRouter()
  const [category, setCategory] = useState<Category | null>(null)
  return {
    category,
    open(c: Category) {
      const need = publishingRequirement(profile)
      if (need) router.push(PROFILE_REQUIREMENTS[need].path)
      else setCategory(c)
    },
    close: () => setCategory(null),
  }
}

export function PublishSheet({ category, onClose, defaultWhere, onPublished }: { defaultWhere?: string; onPublished: (where: string) => void; category: Category | null; onClose: () => void }) {
  return (
    <Sheet open={!!category} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side='bottom' className='campus-publish-sheet'>
        <SheetHeader>
          <SheetTitle>发起组队</SheetTitle>
          <SheetDescription>写下想约的事，同学们会在大厅对应的场所里看到。</SheetDescription>
        </SheetHeader>
        {category && <InviteForm key={category} compact defaultCategory={category} defaultWhere={defaultWhere} onPublished={onPublished} />}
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

export function PlayerSheet({ meeting, player, zone, onClose, onGreet, onChallenge, onDressUp }: { meeting: Place | null; player: HallPlayer | null; zone: ZoneId | null; onClose: () => void; onGreet: (p: HallPlayer) => void; onChallenge: (p: HallPlayer) => void; onDressUp: () => void }) {
  const { openPanel, userId, invites } = useTeam()
  const p = player
  // 在某个场所里点人：先看 ta 在这个板块发的组队；在广场等公共区域则列出 ta 的全部组队
  const z = ZONES.find((x) => x.id === zone)
  const posts = p
    ? invites
      .filter((i) => aid(i) === p.id && (meeting ? atPlace(i, meeting) : !z || i.category === z.id))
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
                {z ? `${p.id === userId ? '我' : 'ta'}在${meeting?.title ?? z.place}发起的组队` : `${p.id === userId ? '我' : 'ta'}发起的组队`}
                {posts.length > 0 && ` · ${posts.length} 个`}
              </span>
              {posts.length > 0
                ? <div className='hall-player-posts'>{posts.map((i) => <InviteCard key={i.id} invite={i} />)}</div>
                : <p className='text-sm text-muted-foreground'>{z ? `ta 还没有在${meeting?.title ?? z.short + '板块'}发起组队` : 'ta 还没有发起组队'}</p>}
            </div>
          </div>
          <div className='hall-sheet-actions'>
            {p.id === userId ? (
              <Button onClick={() => { onClose(); onDressUp() }}><IconShirt />装扮我的形象</Button>
            ) : <>
              <Button variant='outline' onClick={() => onGreet(p)}><IconHandFinger />打招呼</Button>
              <Button variant='outline' disabled={!p.online} onClick={() => onChallenge(p)}><IconSwords />{p.online ? '五子棋 PK' : 'ta 不在线'}</Button>
              <Button onClick={() => { onClose(); openPanel('messages', p.id) }}><IconMessageCircle />私信交友</Button>
            </>}
          </div>
        </>}
      </SheetContent>
    </Sheet>
  )
}
