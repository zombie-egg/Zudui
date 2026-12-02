'use client'

import { InviteDetail } from '@/components/team/invite-detail'
import { useTeam } from '@/lib/store'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/registry/new-york-v4/ui/sheet'

// 点击任意邀请卡片打开的详情面板
export function InviteSheet() {
  const { panel, closePanel, openPanel, invites } = useTeam()
  const open = panel?.name === 'invite'
  const invite = open ? invites.find((i) => i.id === panel?.peer) : undefined
  return (
    <Sheet open={open} onOpenChange={(v) => !v && closePanel()}>
      <SheetContent className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>邀请详情</SheetTitle>
          <SheetDescription>联系方式请在私信里交换，初次见面请选择公共场合</SheetDescription>
        </SheetHeader>
        <div className='px-4 pb-6'>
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
