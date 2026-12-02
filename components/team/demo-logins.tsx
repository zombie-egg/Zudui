'use client'

import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { login } from '@/lib/auth'
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@/lib/demo'
import { Button } from '@/registry/new-york-v4/ui/button'

export function DemoLogins() {
  const router = useRouter()
  return (
    <div className='mt-4 rounded-xl border bg-card p-4 shadow-sm'>
      <h2 className='font-medium'>演示账号（密码统一：{DEMO_PASSWORD}）</h2>
      <p className='mt-1 text-xs text-muted-foreground'>点击任一账号直接登录；可用不同账号互相发起邀请、加入并私信测试。</p>
      <div className='mt-3 grid gap-2 sm:grid-cols-2'>
        {DEMO_ACCOUNTS.map((d) => (
          <Button
            key={d.id}
            type='button'
            variant='secondary'
            className='h-auto justify-start py-2 text-left'
            onClick={async () => {
              const r = await login(d.id, DEMO_PASSWORD)
              if (!r.ok) {
                toast.error(r.error)
                return
              }
              router.push('/')
            }}
          >
            <span className='flex flex-col items-start'>
              <span>{d.name} · {d.profile.school}</span>
              <span className='text-xs font-normal text-muted-foreground'>{d.id}</span>
            </span>
          </Button>
        ))}
      </div>
    </div>
  )
}
