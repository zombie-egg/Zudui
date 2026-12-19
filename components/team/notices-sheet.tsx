'use client'

import { useTeam } from '@/lib/store'
import { fmtTime } from '@/lib/team'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/registry/new-york-v4/ui/sheet'

export function NoticesSheet() {
  const { panel, closePanel, notices, markNoticesRead } = useTeam()
  const open = panel?.name === 'notices'
  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          markNoticesRead()
          closePanel()
        }
      }}
    >
      <SheetContent className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>消息通知</SheetTitle>
          <SheetDescription>这里显示组队动态和举报处理结果，关闭后标为已读。聊天和账号关联许可请到「私信」查看。</SheetDescription>
        </SheetHeader>
        <div className='flex flex-col gap-2 px-4 pb-6'>
          {notices.length === 0 && <p className='py-6 text-center text-sm text-muted-foreground'>暂时没有通知</p>}
          {notices.map((n) => (
            <div key={n.id} className='flex flex-col gap-1 rounded-lg border p-3 text-sm'>
              <div className='flex items-start gap-2'>
                {!n.read && <span className='mt-1.5 size-2 shrink-0 rounded-full bg-red-500' />}
                <p>{n.text}</p>
              </div>
              <span className='text-xs text-muted-foreground'>{fmtTime(n.at)}</span>
            </div>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  )
}
