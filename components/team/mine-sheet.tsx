'use client'

import { useTeam } from '@/lib/store'
import { inviteStatus } from '@/lib/team'
import { Badge } from '@/registry/new-york-v4/ui/badge'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/registry/new-york-v4/ui/sheet'

export function MineSheet() {
  const { panel, closePanel, myInvites, membersOf, toggleClosed, removeInvite } = useTeam()
  const open = panel?.name === 'mine'
  return (
    <Sheet open={open} onOpenChange={(v) => !v && closePanel()}>
      <SheetContent className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>我的邀请</SheetTitle>
          <SheetDescription>你发起的组队邀请，可以结束、重新开放或删除，状态按已加入人数自动更新</SheetDescription>
        </SheetHeader>
        <div className='flex flex-col gap-3 px-4 pb-6'>
          {myInvites.length === 0 && <p className='py-6 text-center text-sm text-muted-foreground'>你还没有发起过邀请，去「邀请卡片」页发布一张吧</p>}
          {myInvites.map((i) => {
            const st = inviteStatus(i)
            const members = membersOf(i.id)
            return (
              <div key={i.id} className='flex flex-col gap-2 rounded-lg border p-3 text-sm'>
                <div className='flex items-start justify-between gap-2'>
                  <span className='font-medium'>{i.what}</span>
                  <Badge variant='outline'>{st}</Badge>
                </div>
                <div className='text-xs text-muted-foreground'>
                  {i.category} · 已加入 {i.joined ?? 1}/{i.limit ?? 2}
                  {members.length > 0 && ` · ${members.join('、')} 已加入`}
                </div>
                <div className='flex gap-2'>
                  <Button size='sm' variant='secondary' onClick={() => toggleClosed(i.id)}>
                    {st === '已结束' ? '重新开放' : '结束邀请'}
                  </Button>
                  {i.id.startsWith('m') && (
                    <Button size='sm' variant='secondary' onClick={() => removeInvite(i.id)}>
                      删除
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </SheetContent>
    </Sheet>
  )
}
