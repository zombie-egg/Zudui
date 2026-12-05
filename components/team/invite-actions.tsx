'use client'

import { useRef, useState, type ReactElement } from 'react'
import { AlertDialog } from 'radix-ui'
import { toast } from 'sonner'

import { useTeam } from '@/lib/store'
import { inviteStatus, type Invite, type Result } from '@/lib/team'
import { Button } from '@/registry/new-york-v4/ui/button'

export function ConfirmInviteAction({
  trigger, title, description, confirmLabel, success, onConfirm,
}: {
  trigger: ReactElement
  title: string
  description: string
  confirmLabel: string
  success: string
  onConfirm: () => Promise<Result>
}) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const openedFrom = useRef<HTMLElement | null>(null)
  const focusFallback = useRef<HTMLElement | null>(null)

  async function confirm() {
    setPending(true)
    setError('')
    const result = await onConfirm()
    setPending(false)
    if (!result.ok) {
      setError(result.error ?? '操作失败，请再试一次。')
      return
    }
    setOpen(false)
    toast.success(success)
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => {
      if (pending) return
      setError('')
      setOpen(next)
    }}>
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className='fixed inset-0 z-[60] bg-black/45 backdrop-blur-[2px]' />
        <AlertDialog.Content
          className='fixed top-1/2 left-1/2 z-[61] flex max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-sm -translate-1/2 flex-col gap-3 overflow-y-auto rounded-2xl border bg-card p-5 text-card-foreground shadow-xl'
          onOpenAutoFocus={() => {
            const trigger = document.activeElement as HTMLElement | null
            openedFrom.current = trigger
            focusFallback.current = trigger?.closest('article')?.querySelector('.invite-detail-button')
              ?? trigger?.closest('[data-slot=sheet-content]')?.querySelector(':scope > button')
              ?? null
          }}
          onCloseAutoFocus={(event) => {
            if (!openedFrom.current?.isConnected && focusFallback.current?.isConnected) {
              event.preventDefault()
              focusFallback.current.focus()
            }
          }}
        >
          <AlertDialog.Title className='text-lg font-bold'>{title}</AlertDialog.Title>
          <AlertDialog.Description className='wrap-anywhere text-sm leading-relaxed text-muted-foreground'>{description}</AlertDialog.Description>
          {error && <p role='alert' className='text-sm text-destructive'>{error}</p>}
          <div className='mt-1 flex flex-wrap justify-end gap-2'>
            <AlertDialog.Cancel asChild><Button variant='outline' disabled={pending}>返回</Button></AlertDialog.Cancel>
            <Button variant='destructive' disabled={pending} onClick={confirm}>{pending ? '处理中…' : confirmLabel}</Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}

export function JoinInviteButton({ invite, className }: { invite: Invite; className?: string }) {
  const { join } = useTeam()
  const [pending, setPending] = useState(false)
  const status = inviteStatus(invite)
  const label = invite.category === '拼车' ? '立即上车' : '加入组队'
  return (
    <Button className={className} disabled={pending || status !== '招募中'} onClick={async () => {
      setPending(true)
      const result = await join(invite.id)
      setPending(false)
      if (result.ok) toast.success('已加入，可以私信发起人约定细节')
      else toast.error(result.error ?? '加入失败，请再试一次')
    }}>{pending ? '加入中…' : status === '招募中' ? label : status}</Button>
  )
}

export function LeaveInviteButton({ invite }: { invite: Invite }) {
  const { leave } = useTeam()
  return (
    <ConfirmInviteAction
      trigger={<Button variant='ghost' size='sm' className='invite-withdraw text-destructive'>退出组队</Button>}
      title='退出这个组队？'
      description={`退出「${invite.what}」后，名额会释放，发起人会收到通知。`}
      confirmLabel='确认退出'
      success='已退出组队'
      onConfirm={() => leave(invite.id)}
    />
  )
}
