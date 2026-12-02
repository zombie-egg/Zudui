'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'

import { useTeam } from '@/lib/store'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/registry/new-york-v4/ui/card'

// 未填写院校信息的用户不能使用组队大厅
export function Gate({ children }: { children: ReactNode }) {
  const { ready, profile } = useTeam()
  if (!ready) return null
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
