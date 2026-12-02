'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { cn } from 'cn'
import { toast } from 'sonner'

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

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const password = String(f.get('password') ?? '')
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters long')
      return
    }
    if (password !== String(f.get('confirm') ?? '')) {
      toast.error('Passwords do not match')
      return
    }
    setBusy(true)
    const r = await register(String(f.get('name') ?? ''), String(f.get('email') ?? ''), password)
    setBusy(false)
    if (!r.ok) {
      toast.error(r.error ?? 'Sign up failed')
      return
    }
    toast.success('Account created')
    router.push('/profile')
  }

  return (
    <div className={cn('flex flex-col gap-6', className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle>Create an account</CardTitle>
          <CardDescription>
            Enter your information below to create your account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor='name'>Full Name</FieldLabel>
                <Input id='name' name='name' type='text' placeholder='John Doe' required />
              </Field>
              <Field>
                <FieldLabel htmlFor='email'>Email</FieldLabel>
                <Input
                  id='email'
                  name='email'
                  type='email'
                  placeholder='m@example.com'
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor='password'>Password</FieldLabel>
                <Input id='password' name='password' type='password' required />
                <FieldDescription>
                  Must be at least 6 characters long.
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor='confirm'>Confirm Password</FieldLabel>
                <Input id='confirm' name='confirm' type='password' required />
              </Field>
              <Field>
                <Button type='submit' disabled={busy}>Create Account</Button>
                <FieldDescription className='text-center'>
                  Already have an account? <a href='/login'>Sign in</a>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
