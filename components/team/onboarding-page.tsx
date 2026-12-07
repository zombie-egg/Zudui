'use client'

import { useRouter } from 'next/navigation'

import { LobbySkeleton } from '@/components/team/gate'
import { ProfileForm } from '@/components/team/profile-form'
import { Brand } from '@/components/team/shell'
import { logout } from '@/lib/auth'
import { PROFILE_REQUIREMENTS, type ProfileStep } from '@/lib/onboarding'
import { useTeam } from '@/lib/store'
import { Button } from '@/registry/new-york-v4/ui/button'

export function OnboardingPage({ step }: { step: ProfileStep }) {
  const router = useRouter()
  const { ready, signedIn, userId } = useTeam()
  const basic = step === 'basic'
  return (
    <main className='onboarding-page'>
      <header className='onboarding-top'>
        <Brand />
        <Button type='button' variant='ghost' onClick={async () => {
          await logout()
          router.replace('/login')
          router.refresh()
        }}>退出登录</Button>
      </header>
      <section className='onboarding-card' aria-labelledby='onboarding-title'>
        <div className='grid gap-2'>
          <p className='onboarding-step'>{basic ? '第 2 步，共 3 步' : '第 3 步，共 3 步'}</p>
          <h1 id='onboarding-title'>{basic ? '完善基础资料' : '完善个人标签'}</h1>
          <p className='text-sm leading-relaxed text-muted-foreground'>
            {basic ? PROFILE_REQUIREMENTS.basic.message + '头像可以稍后修改。' : PROFILE_REQUIREMENTS.tags.message}
          </p>
        </div>
        {!ready ? <LobbySkeleton /> : signedIn && (
          <ProfileForm key={userId} mode={step} onSaved={() => {
            router.replace(basic ? PROFILE_REQUIREMENTS.tags.path : '/profile')
            router.refresh()
          }} onSkipped={() => {
            router.replace('/')
            router.refresh()
          }} />
        )}
      </section>
    </main>
  )
}
