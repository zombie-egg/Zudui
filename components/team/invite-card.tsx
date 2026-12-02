'use client'

import type { ReactNode } from 'react'
import { IconClock, IconFlag, IconMapPin } from '@tabler/icons-react'
import { toast } from 'sonner'

import { useTeam } from '@/lib/store'
import { DEFAULT_AVATAR, inviteStatus, type Invite } from '@/lib/team'
import { Avatar, AvatarFallback, AvatarImage } from '@/registry/new-york-v4/ui/avatar'
import { Badge } from '@/registry/new-york-v4/ui/badge'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Card } from '@/registry/new-york-v4/ui/card'

const MAX_TAGS = 5

export function InviteCard({
  invite,
  score,
  onReport,
  extra,
}: {
  invite: Invite
  score?: number
  onReport?: (id: string) => void
  extra?: ReactNode
}) {
  const { isMine, hasJoined, join, openPanel, avatarOf, nameOf, memberIdsOf } = useTeam()
  const mine = isMine(invite)
  const status = inviteStatus(invite)
  const joined = hasJoined(invite)
  const p = invite.profile

  // 队伍成员：发起人 + 实际加入的人；种子数据里只有人数的成员用默认头像补齐
  const authorAvatar = invite.authorId ? avatarOf(invite.authorId) : p.avatar || DEFAULT_AVATAR
  const memberIds = memberIdsOf(invite.id)
  const anonymous = Math.max(0, (invite.joined ?? 1) - 1 - memberIds.length)
  const members = [
    { key: 'author', name: invite.author, src: authorAvatar },
    ...memberIds.map((id) => ({ key: id, name: nameOf(id), src: avatarOf(id) })),
    ...Array.from({ length: anonymous }, (_, k) => ({ key: `anon-${k}`, name: '成员', src: DEFAULT_AVATAR })),
  ]

  const tags = [
    p.grade,
    p.major,
    p.mbti,
    ...p.interests,
    p.nativeLang && `母语${p.nativeLang}`,
    ...p.learningLangs.map((t) => `学${t}`),
    ...p.games.map((t) => `🎮 ${t}`),
  ].filter(Boolean) as string[]
  const shown = tags.slice(0, MAX_TAGS)
  const more = tags.length - shown.length

  const onJoin = () => {
    const r = join(invite.id)
    if (r.ok) toast.success('已加入，可以私信发起人约定细节')
    else toast.error(r.error)
  }

  return (
    <Card
      role='button'
      tabIndex={0}
      aria-label={`查看邀请详情：${invite.what}`}
      onClick={() => openPanel('invite', invite.id)}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          openPanel('invite', invite.id)
        }
      }}
      className='h-full cursor-pointer gap-2.5 bg-gradient-to-t from-primary/5 to-card px-4 py-3.5 shadow-xs transition hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md focus-visible:ring-2 focus-visible:ring-orange-300 focus-visible:outline-none dark:hover:border-orange-900'
    >
      <div className='flex items-center gap-2'>
        <Avatar className='size-7'>
          <AvatarImage draggable={false} src={authorAvatar} alt={invite.author} className='object-cover' />
          <AvatarFallback className='text-xs'>{invite.author.slice(0, 1)}</AvatarFallback>
        </Avatar>
        <span className='min-w-0 flex-1 truncate text-xs text-muted-foreground'>
          {invite.author} · {invite.school}
        </span>
        {score !== undefined && <Badge>匹配 {score}%</Badge>}
        <Badge variant='outline'>{invite.category}</Badge>
      </div>
      <h3 className='line-clamp-1 text-base font-semibold'>{invite.what}</h3>
      <div className='flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground'>
        {invite.where && (
          <span className='flex items-center gap-1'>
            <IconMapPin className='size-3.5' />
            {invite.where}
          </span>
        )}
        {invite.when && (
          <span className='flex items-center gap-1'>
            <IconClock className='size-3.5' />
            {invite.when}
          </span>
        )}
      </div>
      {invite.requirement && <p className='line-clamp-1 text-xs'>要求：{invite.requirement}</p>}
      {shown.length > 0 && (
        <div className='flex flex-wrap gap-1'>
          {shown.map((t) => (
            <Badge key={t} variant='secondary' className='px-1.5 text-[11px]'>{t}</Badge>
          ))}
          {more > 0 && <Badge variant='outline' className='px-1.5 text-[11px]'>+{more}</Badge>}
        </div>
      )}
      {extra}
      <div className='mt-auto flex items-center gap-2 pt-1'>
        <div className='flex -space-x-1.5'>
          {members.map((m) => (
            <Avatar key={m.key} className='size-6 ring-2 ring-card' title={m.name}>
              <AvatarImage draggable={false} src={m.src} alt={m.name} className='object-cover' />
              <AvatarFallback className='text-[10px]'>{m.name.slice(0, 1)}</AvatarFallback>
            </Avatar>
          ))}
        </div>
        <span className='text-xs whitespace-nowrap text-muted-foreground'>
          {status} · {invite.joined ?? 1}/{invite.limit ?? 2}
        </span>
        {/* 按钮点击不触发打开详情 */}
        {!mine && (
          <div className='ml-auto flex gap-1' onClick={(e) => e.stopPropagation()}>
            <Button size='sm' variant='secondary' className='h-7 px-2.5' disabled={joined || status !== '招募中'} onClick={onJoin}>
              {joined ? '已加入' : '加入'}
            </Button>
            <Button size='sm' variant='secondary' className='h-7 px-2.5' onClick={() => openPanel('messages', invite.authorId ?? invite.author)}>
              私信
            </Button>
            {onReport && (
              <Button variant='ghost' size='icon' className='size-7 text-muted-foreground' title='举报广告' onClick={() => onReport(invite.id)}>
                <IconFlag />
                <span className='sr-only'>举报广告</span>
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}
