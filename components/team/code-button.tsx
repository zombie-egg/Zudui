'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { sendCode } from '@/lib/auth'
import { Button } from '@/registry/new-york-v4/ui/button'

// 「获取验证码」按钮：发送成功后 60 秒倒计时
export function CodeButton({ email, purpose }: { email: () => string; purpose: 'register' | 'login' }) {
  const [left, setLeft] = useState(0)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft((n) => n - 1), 1000)
    return () => clearTimeout(t)
  }, [left])

  const send = async () => {
    const e = email().trim()
    if (!/^\S+@\S+\.\S+$/.test(e)) {
      toast.error('请先填写正确的邮箱')
      return
    }
    setBusy(true)
    const r = await sendCode(e, purpose)
    setBusy(false)
    if (!r.ok) {
      toast.error(r.error)
      const m = r.error?.match(/(\d+) 秒/)
      if (m) setLeft(Number(m[1]))
      return
    }
    toast.success('验证码已发送，请查收邮箱（可能在垃圾邮件里）')
    setLeft(60)
  }

  return (
    <Button type='button' variant='outline' className='shrink-0' disabled={busy || left > 0} onClick={send}>
      {left > 0 ? `${left} 秒后重发` : busy ? '发送中…' : '获取验证码'}
    </Button>
  )
}
