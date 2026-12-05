'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { login } from '@/lib/auth'
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@/lib/demo'
import { useTeam } from '@/lib/store'
import { Button } from '@/registry/new-york-v4/ui/button'

export function DemoLogins() {
  const router = useRouter()
  const { refresh } = useTeam()
  const [busy, setBusy] = useState(false)
  if (process.env.NODE_ENV !== 'development' || process.env.NEXT_PUBLIC_ZUDUI_PREVIEW !== '1') return null

  const [demo] = DEMO_ACCOUNTS
  return (
    <div className='demo-entry'>
      <Button type='button' variant='secondary' disabled={busy} onClick={async () => {
        setBusy(true)
        const result = await login(demo.id, DEMO_PASSWORD)
        if (!result.ok) {
          setBusy(false)
          toast.error(result.error ?? '演示登录失败')
          return
        }
        await refresh()
        router.replace('/')
        setBusy(false)
      }}>{busy ? '正在进入…' : '体验本地演示'}</Button>
      <p>使用校园模拟账号，可以试用加入、发布和私信。</p>
    </div>
  )
}
