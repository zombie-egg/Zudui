'use client'

import { useEffect, useMemo, useState } from 'react'
import { IconArrowLeft, IconLink } from '@tabler/icons-react'
import { toast } from 'sonner'

import { LeaveInviteButton } from '@/components/team/invite-actions'
import { aid } from '@/lib/actions'
import { useTeam } from '@/lib/store'
import { fmtTime, type Message } from '@/lib/team'
import { Avatar, AvatarFallback, AvatarImage } from '@/registry/new-york-v4/ui/avatar'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Input } from '@/registry/new-york-v4/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/registry/new-york-v4/ui/sheet'

export function MessagesSheet() {
  const { panel, closePanel, openPanel, joinedInvites, messages, userId, nameOf, avatarOf, sendMessage, markThreadRead, answerLink } = useTeam()
  const open = panel?.name === 'messages'
  const peer = panel?.peer
  const groups = peer ? joinedInvites.filter((invite) => aid(invite) === peer) : []
  const [text, setText] = useState('')
  // 正在二次确认同意的关联许可
  const [confirming, setConfirming] = useState<string | null>(null)

  useEffect(() => {
    if (open && peer) markThreadRead(peer)
  }, [open, peer, messages.length, markThreadRead])

  const threads = useMemo(() => {
    const m = new Map<string, { peer: string; last: Message; unread: number }>()
    for (const x of messages) {
      const p = x.from === userId ? x.to : x.from
      const un = x.to === userId && !x.read ? 1 : 0
      const t = m.get(p)
      if (!t || x.at > t.last.at) m.set(p, { peer: p, last: x, unread: (t?.unread ?? 0) + un })
      else t.unread += un
    }
    return [...m.values()].sort((a, b) => b.last.at - a.last.at)
  }, [messages, userId])

  const thread = peer
    ? messages.filter((x) => (x.from === userId && x.to === peer) || (x.from === peer && x.to === userId)).sort((a, b) => a.at - b.at)
    : []

  const face = (id: string, cls = 'size-8') => (
    <Avatar className={cls}>
      <AvatarImage src={avatarOf(id)} alt={nameOf(id)} draggable={false} className='object-cover' />
      <AvatarFallback className='text-xs'>{nameOf(id).slice(0, 1)}</AvatarFallback>
    </Avatar>
  )

  const answer = (id: string, accept: boolean) => {
    const r = answerLink(id, accept)
    setConfirming(null)
    if (!r.ok) toast.error(r.error)
    else toast.success(accept ? `已同意，${peer ? nameOf(peer) : '对方'} 现在可以切换到你的账号` : '已拒绝关联许可')
  }

  const linkCard = (x: Message, mine: boolean) => (
    <div className='flex flex-col gap-2 rounded-lg border bg-secondary p-3 text-secondary-foreground'>
      <span className='flex items-center gap-1 font-medium'>
        <IconLink className='size-4' /> 关联许可
      </span>
      <p className='text-xs'>{mine ? `你请求与 ${nameOf(x.to)} 的账号关联` : `${nameOf(x.from)} 请求与你的账号关联，同意后对方可以免密切换到你的账号`}</p>
      {x.status === 'pending' ? (
        mine ? (
          <span className='text-xs text-muted-foreground'>等待对方处理</span>
        ) : confirming === x.id ? (
          <div className='flex flex-col gap-2'>
            <p className='text-xs font-medium'>确认把你的账号关联给 {nameOf(x.from)}？</p>
            <div className='flex gap-2'>
              <Button size='sm' onClick={() => answer(x.id, true)}>确认关联</Button>
              <Button size='sm' variant='ghost' onClick={() => setConfirming(null)}>再想想</Button>
            </div>
          </div>
        ) : (
          <div className='flex gap-2'>
            <Button size='sm' onClick={() => setConfirming(x.id)}>同意</Button>
            <Button size='sm' variant='secondary' onClick={() => answer(x.id, false)}>拒绝</Button>
          </div>
        )
      ) : (
        <span className='text-xs text-muted-foreground'>{x.status === 'accepted' ? '已同意' : '已拒绝'}</span>
      )}
    </div>
  )

  const send = () => {
    if (!peer) return
    const r = sendMessage(peer, text)
    if (!r.ok) {
      toast.error(r.error)
      return
    }
    setText('')
  }

  return (
    <Sheet open={open} onOpenChange={(v) => !v && closePanel()}>
      <SheetContent className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>{peer ? `与 ${nameOf(peer)} 的私信` : '我的私信'}</SheetTitle>
          <SheetDescription>联系方式只能在私信里交换，请注意保护个人信息，不要涉及金钱交易</SheetDescription>
        </SheetHeader>
        <div className='flex flex-1 flex-col gap-3 px-4 pb-4 text-sm'>
          {peer ? (
            <>
              <Button variant='ghost' size='sm' className='w-fit' onClick={() => openPanel('messages')}>
                <IconArrowLeft /> 返回列表
              </Button>
              {groups.length > 0 && (
                <section aria-label='我加入的组队' className='grid gap-2 rounded-xl border bg-card p-3'>
                  <h3 className='font-semibold'>我加入的组队</h3>
                  {groups.map((invite) => (
                    <div key={invite.id} className='flex flex-wrap items-center justify-between gap-x-2 border-t pt-1'>
                      <span className='min-w-0 flex-1 wrap-anywhere'>{invite.what}</span>
                      <LeaveInviteButton invite={invite} />
                    </div>
                  ))}
                </section>
              )}
              {thread.length === 0 && <p className='py-6 text-center text-muted-foreground'>还没有聊天记录，打个招呼吧</p>}
              {thread.map((x) => {
                const mine = x.from === userId
                return (
                  <div key={x.id} className={mine ? 'flex flex-row-reverse items-end gap-2' : 'flex items-end gap-2'}>
                    {face(x.from, 'size-7')}
                    <div className={mine ? 'flex max-w-[75%] flex-col items-end gap-1' : 'flex max-w-[75%] flex-col gap-1'}>
                      {x.kind === 'link' ? (
                        linkCard(x, mine)
                      ) : (
                        <div className={mine ? 'rounded-lg bg-secondary px-3 py-2 wrap-anywhere text-secondary-foreground' : 'rounded-lg border bg-card px-3 py-2 wrap-anywhere'}>{x.text}</div>
                      )}
                      <span className='text-xs text-muted-foreground'>{fmtTime(x.at)}</span>
                    </div>
                  </div>
                )
              })}
            </>
          ) : (
            <>
              {threads.length === 0 && <p className='py-6 text-center text-muted-foreground'>还没有私信，可在组队详情联系发起人。</p>}
              {threads.map((t) => (
                <button key={t.peer} type='button' onClick={() => openPanel('messages', t.peer)} className='flex items-center gap-3 rounded-lg border p-3 text-left hover:bg-muted/50'>
                  <span className='relative'>
                    {face(t.peer, 'size-10')}
                    {t.unread > 0 && <span className='absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-red-500 ring-2 ring-background' />}
                  </span>
                  <span className='flex min-w-0 flex-1 flex-col gap-1'>
                    <span className='flex items-center justify-between gap-2'>
                      <span className='font-medium'>{nameOf(t.peer)}</span>
                      <span className='text-xs text-muted-foreground'>{fmtTime(t.last.at)}</span>
                    </span>
                    <span className='flex items-center justify-between gap-2 text-muted-foreground'>
                      <span className='truncate'>{t.last.kind === 'link' ? '[关联许可]' : t.last.text}</span>
                      {t.unread > 0 && <span className='rounded-full bg-red-500 px-1.5 text-xs text-white'>{t.unread}</span>}
                    </span>
                  </span>
                </button>
              ))}
            </>
          )}
        </div>
        {peer && (
          <SheetFooter className='flex-row gap-2'>
            <Input aria-label='私信内容' value={text} maxLength={500} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) send()
            }} placeholder='输入消息' />
            <Button onClick={send}>
              发送
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  )
}
