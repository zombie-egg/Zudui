'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { IconSchool } from '@tabler/icons-react'

import { BrandPanel } from '@/components/team/auth-layout'
import { DemoLogins } from '@/components/team/demo-logins'
import { useTeam } from '@/lib/store'
import { hasBasicProfile, PROFILE_REQUIREMENTS } from '@/lib/onboarding'
import { Button } from '@/registry/new-york-v4/ui/button'

export function LobbySkeleton() {
  return <div className='lobby-skeleton' role='status'>
    <span className='sr-only'>正在加载组队信息</span>
    <div className='skeleton-block skeleton-hero' aria-hidden='true' />
    <div className='skeleton-block skeleton-filter' aria-hidden='true' />
    <div className='lobby-grid' aria-hidden='true'>
      <div className='skeleton-block skeleton-invite' />
      <div className='skeleton-block skeleton-invite' />
      <div className='skeleton-block skeleton-invite' />
    </div>
  </div>
}

// 仍然要求已登录且填写院校后，才能使用大厅与发布。
export function Gate({ children, requireSchool = true }: { children: ReactNode; requireSchool?: boolean }) {
  const { ready, profile, signedIn } = useTeam()
  if (!ready) return <LobbySkeleton />
  if (!signedIn) {
    return (
      <section className='gate-card'>
        <BrandPanel />
        <div className='gate-action'>
          <h2>登录后加入组队</h2>
          <p>用邮箱登录，和黎安各校的同学一起学习、运动和出发。</p>
          <div className='gate-buttons'>
            <Button asChild><Link href='/login'>登录</Link></Button>
            <Button asChild variant='outline'><Link href='/register'>注册账号</Link></Button>
          </div>
          <DemoLogins />
        </div>
      </section>
    )
  }
  if (requireSchool && !hasBasicProfile(profile)) {
    return (
      <div className='lobby-empty'>
        <span><IconSchool aria-hidden='true' /></span>
        <h2>完善基础资料后进入大厅</h2>
        <p>{PROFILE_REQUIREMENTS.basic.message}</p>
        <Button asChild><Link href={PROFILE_REQUIREMENTS.basic.path}>完善基础资料</Link></Button>
      </div>
    )
  }
  return <>{children}</>
}
