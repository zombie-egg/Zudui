'use client'

import { IconFlag, IconSchool, IconUsers } from '@tabler/icons-react'

import { useTeam } from '@/lib/store'
import { CategoryMark } from '@/components/team/categories'
import { ConfirmInviteAction, JoinInviteButton, LeaveInviteButton } from '@/components/team/invite-actions'
import { InviteFacts } from '@/components/team/invite-card'
import { DEFAULT_AVATAR, fmtTime, inviteStatus, type Invite } from '@/lib/team'
import { Avatar, AvatarFallback, AvatarImage } from '@/registry/new-york-v4/ui/avatar'
import { Badge } from '@/registry/new-york-v4/ui/badge'
import { Button } from '@/registry/new-york-v4/ui/button'

// 邀请详情：完整展示发起人标签、队伍成员，并可直接加入、私信、举报
export function InviteDetail({ invite, onMessage }: { invite: Invite; onMessage: (peer: string) => void }) {
  const { isMine, hasJoined, report, openPanel, avatarOf, nameOf, memberIdsOf } = useTeam()
  const p = invite.profile
  const status = inviteStatus(invite)
  const mine = isMine(invite)
  const joined = hasJoined(invite)
  const authorAvatar = invite.authorId ? avatarOf(invite.authorId) : p.avatar || DEFAULT_AVATAR
  const memberIds = memberIdsOf(invite.id)
  const anonymous = Math.max(0, (invite.joined ?? 1) - 1 - memberIds.length)

  const rows: [string, string[]][] = [
    ['基本', [p.grade, p.major, p.gender, p.mbti, p.zodiac].filter(Boolean) as string[]],
    ['兴趣', p.interests],
    ['语言', [p.nativeLang && `母语 ${p.nativeLang}`, ...p.learningLangs.map((t) => `在学 ${t}`), p.langLevel].filter(Boolean) as string[]],
    ['游戏', p.games],
  ]

  return (
    <div className='flex flex-col gap-4 text-sm'>
      <div className='flex items-center gap-3'>
        <Avatar className='size-11'>
          <AvatarImage src={authorAvatar} alt={invite.author} draggable={false} className='object-cover' />
          <AvatarFallback>{invite.author.slice(0, 1)}</AvatarFallback>
        </Avatar>
        <div className='flex min-w-0 flex-1 flex-col'>
          <span className='font-medium'>{invite.author}</span>
          <span className='flex items-center gap-1 text-xs text-muted-foreground'>
            <IconSchool className='size-3.5' />
            {invite.school} · 发布于 {fmtTime(invite.createdAt)}
          </span>
        </div>
        <CategoryMark category={invite.category} />
      </div>

      <div className='flex flex-col gap-1.5'>
        <h3 className='text-xl font-bold wrap-anywhere'>{invite.what}</h3>
        <InviteFacts invite={invite} />
        {invite.requirement && <p className='rounded-md bg-muted/60 p-2'>搭子要求：{invite.requirement}</p>}
      </div>

      <div className='flex flex-col gap-2'>
        {rows
          .filter(([, v]) => v.length)
          .map(([k, v]) => (
            <div key={k} className='flex gap-2'>
              <span className='w-8 shrink-0 text-xs leading-5 text-muted-foreground'>{k}</span>
              <div className='flex flex-wrap gap-1'>
                {v.map((t) => (
                  <Badge key={t} variant='secondary'>{t}</Badge>
                ))}
              </div>
            </div>
          ))}
      </div>

      <div className='flex flex-col gap-2 rounded-lg border p-3'>
        <span className='flex items-center gap-1 text-xs text-muted-foreground'>
          <IconUsers className='size-3.5' />
          {status} · 已加入 {invite.joined ?? 1}/{invite.limit ?? 2}
        </span>
        <div className='flex flex-wrap gap-3'>
          {[
            { key: 'a', name: `${invite.author}（发起人）`, src: authorAvatar },
            ...memberIds.map((id) => ({ key: id, name: nameOf(id), src: avatarOf(id) })),
            ...Array.from({ length: anonymous }, (_, k) => ({ key: `x${k}`, name: '成员', src: DEFAULT_AVATAR })),
          ].map((m) => (
            <span key={m.key} className='flex items-center gap-1.5 text-xs'>
              <Avatar className='size-6'>
                <AvatarImage src={m.src} alt={m.name} draggable={false} className='object-cover' />
                <AvatarFallback className='text-[10px]'>{m.name.slice(0, 1)}</AvatarFallback>
              </Avatar>
              {m.name}
            </span>
          ))}
        </div>
      </div>

      {mine ? (
        <Button variant='outline' className='w-fit' onClick={() => openPanel('mine', invite.id)}>管理组队</Button>
      ) : (
        <div className='flex flex-wrap gap-2'>
          {!joined && status === '招募中' && <JoinInviteButton invite={invite} />}
          <Button variant='secondary' onClick={() => onMessage(invite.authorId ?? invite.author)}>
            私信
          </Button>
          {joined && <LeaveInviteButton invite={invite} />}
          <ConfirmInviteAction
            trigger={<Button variant='ghost' className='ml-auto text-muted-foreground'><IconFlag aria-hidden='true' />举报广告</Button>}
            title='确认举报广告？'
            description={`举报后，${invite.author} 的账号将被封禁，其邀请将被下架。请确认这条邀请属于广告。`}
            confirmLabel='确认举报'
            success='已举报，相关邀请已下架'
            onConfirm={() => report(invite.id)}
          />
        </div>
      )}
    </div>
  )
}
