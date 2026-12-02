'use client'

import { useState } from 'react'
import { IconChevronLeft, IconChevronRight, IconClock, IconMapPin, IconSchool } from '@tabler/icons-react'

import { InviteDetail } from '@/components/team/invite-detail'

import { useTeam } from '@/lib/store'
import { inviteStatus, type Invite } from '@/lib/team'
import { Badge } from '@/registry/new-york-v4/ui/badge'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Input } from '@/registry/new-york-v4/ui/input'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/registry/new-york-v4/ui/sheet'

// 关键字检索：多个关键字用空格分隔，需要全部命中
function haystack(i: Invite) {
  const p = i.profile
  return [
    i.what, i.where, i.when, i.requirement, i.category, i.author, i.school,
    p.major ?? '', p.grade ?? '', p.mbti ?? '', p.zodiac ?? '', p.nativeLang ?? '',
    ...p.interests, ...p.learningLangs, ...p.games, inviteStatus(i),
  ]
    .join(' ')
    .toLowerCase()
}

export function SearchSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { profile, invites, openPanel } = useTeam()
  const [q, setQ] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  // 从最新的邀请列表里取，加入或举报后详情会同步刷新
  const opened = openId ? invites.find((i) => i.id === openId) : undefined
  const terms = q.toLowerCase().split(' ').filter(Boolean)
  const results = terms.length
    ? invites.filter((i) => {
        const h = haystack(i)
        return terms.every((t) => h.includes(t))
      })
    : []

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        if (!v) setOpenId(null)
        onOpenChange(v)
      }}
    >
      <SheetContent className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>搜索</SheetTitle>
          <SheetDescription>按关键字检索组队邀请，可搜标题、地点、时间、要求、学校、兴趣等，多个关键字用空格隔开</SheetDescription>
        </SheetHeader>
        <div className='flex flex-col gap-4 px-4 pb-6'>
          {opened ? (
            <>
              <Button variant='ghost' size='sm' className='-ml-2 w-fit' onClick={() => setOpenId(null)}>
                <IconChevronLeft /> 返回搜索结果
              </Button>
              <InviteDetail
                invite={opened}
                onMessage={(peer) => {
                  setOpenId(null)
                  onOpenChange(false)
                  openPanel('messages', peer)
                }}
              />
            </>
          ) : !profile?.school ? (
            <p className='text-sm text-muted-foreground'>请先在「我的标签」填写学校，才能检索组队邀请。</p>
          ) : (
            <>
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder='如：英语 图书馆' autoFocus />
              {terms.length > 0 && <p className='text-xs text-muted-foreground'>找到 {results.length} 条邀请</p>}
              <div className='flex flex-col gap-3'>
                {results.map((i) => (
                  <button
                    key={i.id}
                    type='button'
                    onClick={() => setOpenId(i.id)}
                    className='flex flex-col gap-2 rounded-lg border p-3 text-left text-sm transition-colors hover:border-orange-300 hover:bg-orange-50/60 dark:hover:border-orange-900 dark:hover:bg-orange-950/30'
                  >
                    <div className='flex items-start justify-between gap-2'>
                      <span className='font-medium'>{i.what}</span>
                      <Badge variant='outline'>{i.category}</Badge>
                    </div>
                    <div className='flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground'>
                      <span className='flex items-center gap-1'>
                        <IconSchool className='size-3.5' />
                        {i.author} · {i.school}
                      </span>
                      {i.where && (
                        <span className='flex items-center gap-1'>
                          <IconMapPin className='size-3.5' />
                          {i.where}
                        </span>
                      )}
                      {i.when && (
                        <span className='flex items-center gap-1'>
                          <IconClock className='size-3.5' />
                          {i.when}
                        </span>
                      )}
                    </div>
                    <div className='flex items-center justify-between text-xs'>
                      <span className='text-muted-foreground'>{i.requirement}</span>
                      <span className='flex shrink-0 items-center gap-1'>
                        <Badge variant='secondary'>{inviteStatus(i)}</Badge>
                        <IconChevronRight className='size-4 text-muted-foreground' />
                      </span>
                    </div>
                  </button>
                ))}
                {terms.length > 0 && results.length === 0 && (
                  <p className='py-6 text-center text-sm text-muted-foreground'>没有找到相关邀请，换个关键字试试</p>
                )}
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
