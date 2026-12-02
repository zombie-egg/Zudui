'use client'

import { useState } from 'react'

import { AssistantPanel } from '@/components/team/assistant-panel'
import { FAQ } from '@/lib/faq'
import { DISCLAIMER } from '@/lib/team'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/registry/new-york-v4/ui/sheet'

export function HelpSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [tab, setTab] = useState<'ai' | 'faq'>('ai')
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className='flex flex-col overflow-y-auto sm:max-w-md'>
        <SheetHeader>
          <SheetTitle>帮助</SheetTitle>
          <SheetDescription>让 AI 助手帮你找搭子、起草邀请，或查看常见问题</SheetDescription>
        </SheetHeader>
        <div className='flex flex-1 flex-col gap-4 px-4 pb-4 text-sm'>
          <div className='grid grid-cols-2 rounded-lg bg-muted p-1'>
            {(['ai', 'faq'] as const).map((t) => (
              <button
                key={t}
                type='button'
                onClick={() => setTab(t)}
                className={tab === t ? 'rounded-md bg-background py-1.5 font-medium shadow-sm' : 'rounded-md py-1.5 text-muted-foreground'}
              >
                {t === 'ai' ? 'AI 助手' : '常见问题'}
              </button>
            ))}
          </div>
          {/* 切到常见问题时对话记录保留，只是隐藏 */}
          <div className={tab === 'ai' ? 'flex flex-1 flex-col' : 'hidden'}>
            <AssistantPanel />
          </div>
          {tab === 'faq' && (
            <div className='flex flex-col gap-5'>
              {FAQ.map((f) => (
                <div key={f.q} className='flex flex-col gap-1'>
                  <h3 className='font-medium'>{f.q}</h3>
                  <p className='text-muted-foreground'>{f.a}</p>
                </div>
              ))}
              <p className='rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground'>{DISCLAIMER}</p>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
