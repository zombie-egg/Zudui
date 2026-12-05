'use client'

import type { ReactNode } from 'react'
import { IconArrowUpRight, IconBolt, IconClock, IconMapPin, IconPoint } from '@tabler/icons-react'

import { CategoryMark } from '@/components/team/categories'
import { JoinInviteButton, LeaveInviteButton } from '@/components/team/invite-actions'
import { useTeam } from '@/lib/store'
import { DEFAULT_AVATAR, inviteStatus, type Invite } from '@/lib/team'
import { Avatar, AvatarFallback, AvatarImage } from '@/registry/new-york-v4/ui/avatar'
import { Button } from '@/registry/new-york-v4/ui/button'

export function InviteFacts({ invite }: { invite: Invite }) {
  const [start, finish] = invite.category === '拼车' ? invite.where.split(/\s+→\s+/) : []
  return (
    <div className='invite-facts'>
      {invite.when && <div><IconClock aria-hidden='true' /><span>{invite.when}</span></div>}
      {invite.where && (
        <div>
          <IconMapPin aria-hidden='true' />
          {start && finish ? (
            <span className='invite-route'><span>{start}</span><span className='invite-route-arrow' aria-label='到'>→</span><span>{finish}</span></span>
          ) : <span>{invite.where}</span>}
        </div>
      )}
    </div>
  )
}

function Spots({ count, limit, closed }: { count: number; limit: number; closed?: boolean }) {
  return (
    <div className='invite-spots' data-closed={closed || undefined}>
      <span><strong>{count}</strong> / {limit} 人</span>
      <div className='invite-progress' role='progressbar' aria-label='组队人数' aria-valuenow={Math.min(count, limit)} aria-valuemax={limit} aria-valuetext={`已加入 ${count} 人，上限 ${limit} 人`}>
        {Array.from({ length: limit }, (_, index) => <i key={index} data-filled={index < count || undefined} />)}
      </div>
    </div>
  )
}

export function InviteCard({
  invite: original, score, extra,
}: {
  invite: Invite
  score?: number
  extra?: ReactNode
}) {
  const { invites, isMine, hasJoined, openPanel, avatarOf, nameOf, memberIdsOf, now } = useTeam()
  const invite = invites.find((entry) => entry.id === original.id)
  if (!invite) return null
  const mine = isMine(invite)
  const status = inviteStatus(invite)
  const joined = hasJoined(invite)
  const count = invite.joined ?? 1
  const limit = invite.limit ?? 2
  const remaining = limit - count
  const open = status === '招募中'
  // Only structured local date/time strings can safely drive urgency.
  const departure = invite.category === '拼车' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(invite.when)
    ? new Date(invite.when.replace(' ', 'T')).getTime() - now
    : 0
  const soon = open && departure > 0 && departure < 60 * 60 * 1000
  const urgent = !joined && open && (soon || remaining === 1)
  const stateLabel = joined && status !== '已结束' ? '已加入' : soon ? '马上出发' : urgent ? '仅差 1 人' : status
  const authorAvatar = invite.authorId ? avatarOf(invite.authorId) : invite.profile.avatar
  const memberIds = memberIdsOf(invite.id)
  const members = [
    { key: 'author', name: invite.author, src: authorAvatar },
    ...memberIds.map((id) => ({ key: id, name: nameOf(id), src: avatarOf(id) })),
    ...Array.from({ length: Math.max(0, count - 1 - memberIds.length) }, (_, k) => ({ key: `anon-${k}`, name: '成员', src: undefined })),
  ]

  return (
    <article className='invite-card'>
      <div className='invite-card-meta'>
        <CategoryMark category={invite.category} />
        {score !== undefined && <span className='invite-score'>匹配 {score}%</span>}
        <span className='invite-status' data-open={open || undefined} data-urgent={urgent || undefined}>
          {urgent ? <IconBolt aria-hidden='true' /> : <IconPoint aria-hidden='true' />}{stateLabel}
        </span>
      </div>
      <h3 className='invite-title'>
        <button type='button' className='invite-detail-button' onClick={() => openPanel('invite', invite.id)} aria-label={`查看邀请详情：${invite.what}`}>
          <span>{invite.what}</span><IconArrowUpRight aria-hidden='true' />
        </button>
      </h3>
      <InviteFacts invite={invite} />
      {invite.requirement && <p className='invite-note'>{invite.requirement}</p>}
      {extra}
      <div className='invite-card-footer'>
        <div className='invite-members' title={`${invite.author} · ${invite.school}`}>
          <div className='invite-avatar-stack' aria-hidden='true'>
            {members.slice(0, 3).map((m, index) => (
              <Avatar key={m.key} className='invite-avatar' data-avatar-tone={index}>
                {m.src && m.src !== DEFAULT_AVATAR && <AvatarImage src={m.src} alt='' />}
                <AvatarFallback>{m.name.slice(0, 1)}</AvatarFallback>
              </Avatar>
            ))}
            {members.length > 3 && <span className='invite-avatar-more'>+{members.length - 3}</span>}
          </div>
          <span>{invite.author} · {invite.school}</span>
        </div>
        <Spots count={count} limit={limit} closed={!open} />
        <div className='invite-card-actions'>
          {mine ? (
            <Button className='invite-join' variant='outline' onClick={() => openPanel('mine', invite.id)}>管理组队</Button>
          ) : joined ? (
            <>
              <LeaveInviteButton invite={invite} />
              <Button className='invite-join' variant='outline' size='sm' onClick={() => openPanel('messages', invite.authorId ?? invite.author)}>私信</Button>
            </>
          ) : <JoinInviteButton invite={invite} className='invite-join' />}
        </div>
      </div>
    </article>
  )
}
