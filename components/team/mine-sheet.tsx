'use client'

import { useState } from 'react'
import { toast } from 'sonner'

import { ConfirmInviteAction, LeaveInviteButton } from '@/components/team/invite-actions'
import { MeetingField } from './meeting-field'
import { Input } from '@/registry/new-york-v4/ui/input'
import { useTeam } from '@/lib/store'
import { inviteStatus, type Invite } from '@/lib/team'
import { Badge } from '@/registry/new-york-v4/ui/badge'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/registry/new-york-v4/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/registry/new-york-v4/ui/tabs'

function EditMeeting({ invite }: { invite: Invite }) {
  const { relocate } = useTeam()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [pending, setPending] = useState(false)
  const ride = invite.category === '拼车'
  const [start, end] = ride ? invite.where.split(' → ') : [invite.where, '']
  if (!editing) return <Button size='sm' variant='outline' onClick={() => {
    setValue(ride && start === '待定' ? '' : start)
    setEditing(true)
  }}>修改地点</Button>

  return <form className='grid w-full min-w-0 gap-2' onSubmit={async e => {
    e.preventDefault()
    if (pending) return
    setPending(true)
    const where = end ? (value.trim() || '待定') + ' → ' + end : value.trim()
    const result = await relocate(invite.id, where)
    setPending(false)
    if (!result.ok) return toast.error(result.error ?? '修改失败，请重试')
    toast.success('地点已更新')
    setEditing(false)
  }}>
    <label className='grid gap-1 text-sm font-medium'>{ride ? '出发地' : '碰面地点'}（选填）
      <Input autoFocus maxLength={40} value={value} placeholder='例如：图书馆二楼' onChange={e => setValue(e.target.value)} />
    </label>
    <MeetingField value={value} change={setValue} />
    {end && <span>目的地保留为「{end}」</span>}
    <div className='flex flex-wrap gap-2'>
      <Button disabled={pending} type='submit'>保存地点</Button>
      <Button type='button' variant='outline' disabled={pending} onClick={() => setValue('')}>清空</Button>
      <Button type='button' variant='ghost' disabled={pending} onClick={() => setEditing(false)}>取消</Button>
    </div>
  </form>
}

function CreatedInviteActions({ invite }: { invite: Invite }) {
  const { setInviteClosed, removeInvite } = useTeam()
  const [pending, setPending] = useState(false)

  async function reopen() {
    setPending(true)
    const result = await setInviteClosed(invite.id, false)
    setPending(false)
    if (result.ok) toast.success('已重新开放招募')
    else toast.error(result.error ?? '操作失败，请再试一次')
  }

  return (
    <div className='flex flex-wrap gap-2'>
      {invite.id.startsWith('m') && <EditMeeting invite={invite} />}
      {invite.closed ? (
        <Button variant='secondary' size='sm' disabled={pending} onClick={reopen}>{pending ? '处理中…' : '重新开放'}</Button>
      ) : (
        <ConfirmInviteAction
          trigger={<Button variant='secondary' size='sm'>结束招募</Button>}
          title='结束这个组队的招募？'
          description={`「${invite.what}」将停止接受新成员，已加入的队员会收到通知。之后可在这里重新开放。`}
          confirmLabel='确认结束'
          success='已结束招募'
          onConfirm={() => setInviteClosed(invite.id, true)}
        />
      )}
      {invite.id.startsWith('m') && (
        <ConfirmInviteAction
          trigger={<Button variant='ghost' size='sm' className='text-destructive'>删除邀请</Button>}
          title='删除这条组队邀请？'
          description={`「${invite.what}」及其报名记录将被移除。删除后无法恢复。`}
          confirmLabel='确认删除'
          success='已删除邀请'
          onConfirm={() => removeInvite(invite.id)}
        />
      )}
    </div>
  )
}

function GroupRow({ invite, created }: { invite: Invite; created?: boolean }) {
  const { membersOf, openPanel } = useTeam()
  const members = created ? membersOf(invite.id) : []
  return (
    <article className='grid gap-2 rounded-xl border bg-card p-3 text-sm'>
      <div className='flex items-center justify-between gap-2'>
        <button type='button' className='min-h-11 text-left font-semibold wrap-anywhere hover:underline' onClick={() => openPanel('invite', invite.id)}>
          {invite.what}
        </button>
        <Badge variant='outline'>{inviteStatus(invite)}</Badge>
      </div>
      <p className='wrap-anywhere text-xs text-muted-foreground'>
        {invite.category} · {created ? `已加入 ${invite.joined ?? 1}/${invite.limit ?? 2}` : `发起人 ${invite.author}`}
        {members.length > 0 && ` · ${members.join('、')} 已加入`}
      </p>
      {invite.where && <p className='wrap-anywhere text-sm'>碰面地点 · {invite.where}</p>}
      {created ? <CreatedInviteActions invite={invite} /> : (
        <div className='flex flex-wrap gap-2'>
          <Button variant='secondary' size='sm' onClick={() => openPanel('messages', invite.authorId ?? invite.author)}>私信</Button>
          <LeaveInviteButton invite={invite} />
        </div>
      )}
    </article>
  )
}

export function MineSheet() {
  const { panel, closePanel, myInvites, joinedInvites } = useTeam()
  const open = panel?.name === 'mine'
  const focusId = open ? panel.peer : undefined
  const focused = myInvites.find((invite) => invite.id === focusId)
  const created = focused ? [focused, ...myInvites.filter((invite) => invite.id !== focused.id)] : myInvites
  return (
    <Sheet open={open} onOpenChange={(v) => !v && closePanel()}>
      <SheetContent className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>我的组队</SheetTitle>
          <SheetDescription>查看已加入的活动，或管理你发起的招募。</SheetDescription>
        </SheetHeader>
        <Tabs key={focusId ?? 'all'} defaultValue={focused ? 'created' : 'joined'} className='min-w-0 px-4 pb-6'>
          <TabsList aria-label='组队列表' className='min-h-12 w-full'>
            <TabsTrigger className='min-h-10' value='joined'>我加入的</TabsTrigger>
            <TabsTrigger className='min-h-10' value='created'>我发起的</TabsTrigger>
          </TabsList>
          <TabsContent value='joined' className='space-y-2'>
            {joinedInvites.length === 0 && <p className='py-7 text-center text-sm text-muted-foreground'>你还没有加入组队，可以去大厅看看正在招募的活动。</p>}
            {joinedInvites.map((invite) => <GroupRow key={invite.id} invite={invite} />)}
          </TabsContent>
          <TabsContent value='created' className='space-y-2'>
            {created.length === 0 && <p className='py-7 text-center text-sm text-muted-foreground'>你还没有发布过组队邀请。</p>}
            {created.map((invite) => <GroupRow key={invite.id} invite={invite} created />)}
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  )
}
