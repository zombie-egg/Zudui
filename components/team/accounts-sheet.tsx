'use client'

import { useState } from 'react'
import { toast } from 'sonner'

import { switchTo } from '@/lib/auth'
import { useTeam } from '@/lib/store'
import { Avatar, AvatarFallback, AvatarImage } from '@/registry/new-york-v4/ui/avatar'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/registry/new-york-v4/ui/field'
import { Input } from '@/registry/new-york-v4/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/registry/new-york-v4/ui/sheet'

export function AccountsSheet() {
  const { panel, closePanel, openPanel, userId, nameOf, avatarOf, messages, requestLink, linked, unlink, names } = useTeam()
  const open = panel?.name === 'accounts'
  const [email, setEmail] = useState('')

  // 我发出、对方还没处理的关联许可
  const pending = messages.filter((m) => m.kind === 'link' && m.status === 'pending' && m.from === userId)

  const add = () => {
    const e = email.trim().toLowerCase()
    if (!names[e]) {
      toast.error('该账号还没有注册')
      return
    }
    const r = requestLink(e)
    if (!r.ok) {
      toast.error(r.error)
      return
    }
    toast.success(`已向 ${nameOf(e)} 发送关联许可，对方同意后即可切换`)
    setEmail('')
  }

  const row = (id: string, current: boolean) => (
    <div key={id} className='flex items-center gap-3 rounded-lg border p-3 text-sm'>
      <Avatar className='size-9'>
        <AvatarImage src={avatarOf(id)} alt={nameOf(id)} draggable={false} className='object-cover' />
        <AvatarFallback>{nameOf(id).slice(0, 1)}</AvatarFallback>
      </Avatar>
      <div className='flex min-w-0 flex-1 flex-col'>
        <span className='font-medium'>{nameOf(id)}</span>
        <span className='truncate text-xs text-muted-foreground'>{id}</span>
      </div>
      {current ? (
        <span className='text-xs text-muted-foreground'>当前</span>
      ) : (
        <div className='flex gap-1'>
          <Button
            size='sm'
            variant='secondary'
            onClick={async () => {
              const r = await switchTo(id)
              if (!r.ok) {
                toast.error(r.error ?? '切换失败，请重新关联该账号')
                return
              }
              closePanel()
              toast.success(`已切换到 ${nameOf(id)}`)
            }}
          >
            切换
          </Button>
          <Button
            size='sm'
            variant='ghost'
            className='text-muted-foreground'
            onClick={() => unlink(id)}
          >
            取消关联
          </Button>
        </div>
      )}
    </div>
  )

  return (
    <Sheet open={open} onOpenChange={(v) => !v && closePanel()}>
      <SheetContent className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>切换账号</SheetTitle>
          <SheetDescription>在已关联的账号之间切换，关联后切换无需再输入密码</SheetDescription>
        </SheetHeader>
        <div className='flex flex-col gap-3 px-4 pb-6'>
          {row(userId, true)}
          {linked.map((id) => row(id, false))}
          {!linked.length && <p className='text-xs text-muted-foreground'>还没有关联其他账号</p>}
          <div className='mt-3 rounded-lg border p-4'>
            <h3 className='mb-1 text-sm font-medium'>添加关联账号</h3>
            <p className='mb-3 text-xs text-muted-foreground'>只能关联已经注册的账号。系统会给对方私信发一条「关联许可」，对方同意并确认后才会关联</p>
            <FieldGroup className='gap-3'>
              <Field>
                <FieldLabel htmlFor='link-email'>对方邮箱</FieldLabel>
                <Input id='link-email' type='email' value={email} onChange={(e) => setEmail(e.target.value)} placeholder='已注册的邮箱' />
              </Field>
              <Button type='button' disabled={!email.trim()} onClick={add}>
                发送关联许可
              </Button>
            </FieldGroup>
            {pending.length > 0 && (
              <div className='mt-4 flex flex-col gap-2'>
                <p className='text-xs font-medium'>等待对方同意</p>
                {pending.map((m) => (
                  <button
                    key={m.id}
                    type='button'
                    onClick={() => openPanel('messages', m.to)}
                    className='flex items-center justify-between rounded-md border border-dashed p-2 text-left text-xs hover:bg-muted/50'
                  >
                    <span>{nameOf(m.to)} · {m.to}</span>
                    <span className='text-muted-foreground'>待处理</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
