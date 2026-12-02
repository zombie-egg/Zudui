'use client'

import { IconClock, IconFlag, IconMapPin, IconSchool } from '@tabler/icons-react'

import { ME } from '@/lib/store'
import type { Invite } from '@/lib/team'
import { Avatar, AvatarFallback } from '@/registry/new-york-v4/ui/avatar'
import { Badge } from '@/registry/new-york-v4/ui/badge'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/registry/new-york-v4/ui/card'

export function InviteCard({
  invite,
  score,
  onReport,
}: {
  invite: Invite
  score?: number
  onReport?: (id: string) => void
}) {
  const p = invite.profile
  const tags = [p.grade, p.major, p.gender, p.mbti, p.zodiac].filter(Boolean) as string[]
  return (
    <Card className='@container/card bg-gradient-to-t from-primary/5 to-card shadow-xs'>
      <CardHeader>
        <div className='flex items-center gap-2'>
          <Avatar className='h-8 w-8 rounded-lg'>
            <AvatarFallback className='rounded-lg'>{invite.author.slice(0, 1)}</AvatarFallback>
          </Avatar>
          <CardDescription className='flex items-center gap-1'>
            {invite.author} · <IconSchool className='size-4' />
            {invite.school}
          </CardDescription>
        </div>
        <CardTitle className='text-xl font-semibold'>{invite.what}</CardTitle>
        <CardAction className='flex flex-col items-end gap-1'>
          <Badge variant='outline'>{invite.category}</Badge>
          {score !== undefined && <Badge>匹配度 {score}%</Badge>}
        </CardAction>
      </CardHeader>
      <CardContent className='flex flex-col gap-3 text-sm'>
        <div className='flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground'>
          {invite.where && (
            <span className='flex items-center gap-1'>
              <IconMapPin className='size-4' />
              {invite.where}
            </span>
          )}
          {invite.when && (
            <span className='flex items-center gap-1'>
              <IconClock className='size-4' />
              {invite.when}
            </span>
          )}
        </div>
        {invite.requirement && <p>搭子要求：{invite.requirement}</p>}
        <div className='flex flex-wrap gap-1.5'>
          {tags.map((t) => (
            <Badge key={t} variant='secondary'>{t}</Badge>
          ))}
          {p.interests.map((t) => (
            <Badge key={t} variant='outline'>{t}</Badge>
          ))}
          {p.nativeLang && <Badge variant='outline'>母语 {p.nativeLang}</Badge>}
          {p.learningLangs.map((t) => (
            <Badge key={t} variant='outline'>学{t}</Badge>
          ))}
          {p.langLevel && <Badge variant='outline'>{p.langLevel}</Badge>}
          {p.games.map((t) => (
            <Badge key={t} variant='outline'>🎮 {t}</Badge>
          ))}
        </div>
      </CardContent>
      {onReport && invite.author !== ME && (
        <CardFooter>
          <Button variant='ghost' size='sm' className='ml-auto text-muted-foreground' onClick={() => onReport(invite.id)}>
            <IconFlag /> 举报广告
          </Button>
        </CardFooter>
      )}
    </Card>
  )
}
