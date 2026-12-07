'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { cn } from 'cn'
import { toast } from 'sonner'

import { CodeButton } from '@/components/team/code-button'
import { login, loginWithCode } from '@/lib/auth'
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

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  const router = useRouter()
  const [busy, setBusy] = React.useState(false)
  // 两种登录方式：密码 / 邮箱验证码
  const [mode, setMode] = React.useState<'password' | 'code'>('password')
  const emailRef = React.useRef<HTMLInputElement>(null)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true)
    const email = String(f.get('email') ?? '')
    const r = mode === 'password' ? await login(email, String(f.get('password') ?? '')) : await loginWithCode(email, String(f.get('code') ?? ''))
    setBusy(false)
    if (!r.ok) {
      toast.error(r.error ?? '登录失败')
      return
    }
    router.replace('/')
    router.refresh()
  }

  return (
    <div className={cn('flex flex-col gap-6', className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle>登录账号</CardTitle>
          <CardDescription>
            {mode === 'password' ? '输入邮箱和密码登录组队大厅' : '输入邮箱，用收到的 6 位验证码登录'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className='mb-5 grid grid-cols-2 rounded-lg bg-muted p-1 text-sm'>
            {(['password', 'code'] as const).map((m) => (
              <button
                key={m}
                type='button'
                onClick={() => setMode(m)}
                className={cn('rounded-md py-1.5 transition', mode === m ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground')}
              >
                {m === 'password' ? '密码登录' : '验证码登录'}
              </button>
            ))}
          </div>
          <form onSubmit={onSubmit}>
            <FieldGroup>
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
              {mode === 'password' ? (
                <Field>
                  <div className='flex items-center'>
                    <FieldLabel htmlFor='password'>密码</FieldLabel>
                    <button
                      type='button'
                      onClick={() => setMode('code')}
                      className='ml-auto inline-block text-sm underline-offset-4 hover:underline'
                    >
                      忘记密码？用验证码登录
                    </button>
                  </div>
                  <Input id='password' name='password' type='password' autoComplete='current-password' required />
                </Field>
              ) : (
                <Field>
                  <FieldLabel htmlFor='code'>验证码</FieldLabel>
                  <div className='flex gap-2'>
                    <Input id='code' name='code' inputMode='numeric' autoComplete='one-time-code' maxLength={6} pattern='\d{6}' placeholder='6 位数字' required />
                    <CodeButton email={() => emailRef.current?.value ?? ''} purpose='login' />
                  </div>
                </Field>
              )}
              <Field>
                <Button type='submit' disabled={busy}>登录</Button>
                <Button variant='outline' type='button'>
                  使用 Google 登录
                </Button>
                <FieldDescription className='text-center'>
                  还没有账号？<a href='/register'>去注册</a>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
