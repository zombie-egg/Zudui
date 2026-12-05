'use client'

import { useRef } from 'react'
import { InviteDetail } from '@/components/team/invite-detail'
import { useTeam } from '@/lib/store'
import { useIsMobile } from '@/registry/new-york-v4/hooks/use-mobile'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/registry/new-york-v4/ui/sheet'

// 点击任意邀请卡片打开的详情面板
export function InviteSheet() {
  const { panel, closePanel, openPanel, invites } = useTeam()
  const mobile = useIsMobile()
  const open = panel?.name === 'invite'
  const invite = open ? invites.find((i) => i.id === panel?.peer) : undefined
  const triggerFocus = useRef<HTMLElement | null>(null)
  return (
    <Sheet open={open} onOpenChange={(v) => !v && closePanel()}>
      <SheetContent side={mobile ? 'bottom' : 'right'} className='invite-detail-sheet overflow-y-auto' onOpenAutoFocus={() => {
        triggerFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      }} onCloseAutoFocus={(event) => {
        if (!panel && triggerFocus.current?.isConnected) {
          event.preventDefault()
          triggerFocus.current.focus()
        }
      }}>
        <SheetHeader>
          <SheetTitle>邀请详情</SheetTitle>
          <SheetDescription>联系方式请在私信里交换，初次见面请选择公共场合</SheetDescription>
        </SheetHeader>
        <div className='px-6 pb-6'>
          {invite ? (
            <InviteDetail invite={invite} onMessage={(peer) => openPanel('messages', peer)} />
          ) : (
            <p className='py-6 text-center text-sm text-muted-foreground'>这条邀请已下架</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
