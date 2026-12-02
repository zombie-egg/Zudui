'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { cn } from 'cn'
import { toast } from 'sonner'

import { CodeButton } from '@/components/team/code-button'
import { register } from '@/lib/auth'
import { Button } from '@/registry/new-york-v4/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/registry/new-york-v4/ui/card'
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@/registry/new-york-v4/ui/field'
import { Input } from '@/registry/new-york-v4/ui/input'

export function SignupForm({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  const router = useRouter()
  const [busy, setBusy] = React.useState(false)
  const emailRef = React.useRef<HTMLInputElement>(null)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const password = String(f.get('password') ?? '')
    if (password.length < 6) {
      toast.error('密码至少需要 6 位')
      return
    }
    if (password !== String(f.get('confirm') ?? '')) {
      toast.error('两次输入的密码不一致')
      return
    }
    setBusy(true)
    const r = await register(String(f.get('name') ?? ''), String(f.get('email') ?? ''), password, String(f.get('code') ?? ''))
    setBusy(false)
    if (!r.ok) {
      toast.error(r.error ?? '注册失败')
      return
    }
    toast.success('注册成功')
    router.push('/profile')
    router.refresh()
  }

  return (
    <div className={cn('flex flex-col gap-6', className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle>注册账号</CardTitle>
          <CardDescription>
            填写以下信息创建你的账号
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor='name'>昵称</FieldLabel>
                <Input id='name' name='name' type='text' placeholder='如：小林' required />
              </Field>
              <Field>
                <FieldLabel htmlFor='email'>邮箱</FieldLabel>
                <Input
                  id='email'
                  name='email'
                  type='email'
                  placeholder='m@example.com'
                  ref={emailRef}
                  autoComplete='email'
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor='code'>邮箱验证码</FieldLabel>
                <div className='flex gap-2'>
                  <Input id='code' name='code' inputMode='numeric' autoComplete='one-time-code' maxLength={6} pattern='\d{6}' placeholder='6 位数字' required />
                  <CodeButton email={() => emailRef.current?.value ?? ''} purpose='register' />
                </div>
              </Field>
              <Field>
                <FieldLabel htmlFor='password'>密码</FieldLabel>
                <Input id='password' name='password' type='password' autoComplete='new-password' required />
                <FieldDescription>
                  至少 6 位
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor='confirm'>确认密码</FieldLabel>
                <Input id='confirm' name='confirm' type='password' autoComplete='new-password' required />
              </Field>
              <Field>
                <Button type='submit' disabled={busy}>注册</Button>
                <FieldDescription className='text-center'>
                  已有账号？<a href='/login'>去登录</a>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
