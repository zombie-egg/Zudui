'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'

import { BrandPanel } from '@/components/team/auth-layout'
import { useTeam } from '@/lib/store'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/registry/new-york-v4/ui/card'

// 未填写院校信息的用户不能使用组队大厅
export function Gate({ children }: { children: ReactNode }) {
  const { ready, profile, signedIn } = useTeam()
  if (!ready) return null
  if (!signedIn) {
    return (
      // 未登录：宣传背景铺满整个内容区（抵消外层内边距），登录/注册入口放在虚化 logo 下方
      <BrandPanel className='-mx-4 -my-4 min-h-[calc(100svh-3rem)] md:-my-6 md:min-h-[calc(100svh-4rem)] md:rounded-b-xl lg:-mx-6'>
        <p className='max-w-xs text-sm text-muted-foreground sm:max-w-none'>登录后即可查看和发布组队邀请，还没有账号就用邮箱注册一个吧</p>
        <div className='flex gap-3'>
          <Button asChild size='lg' className='min-w-28 bg-orange-600 text-white hover:bg-orange-700 dark:bg-orange-600 dark:text-white dark:hover:bg-orange-500'>
            <Link href='/login'>登录</Link>
          </Button>
          <Button asChild size='lg' variant='outline' className='min-w-28 border-orange-300 bg-white/70 text-orange-700 hover:bg-orange-50 dark:bg-transparent dark:text-orange-300'>
            <Link href='/register'>注册</Link>
          </Button>
        </div>
      </BrandPanel>
    )
  }
  if (!profile?.school) {
    return (
      <Card className='mx-auto w-full max-w-md'>
        <CardHeader>
          <CardTitle>先打好标签，再进组队大厅</CardTitle>
          <CardDescription>未填写院校信息的用户不能使用组队大厅，填写学校后即可进入。</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href='/profile'>去填写标签</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }
  return <>{children}</>
}
