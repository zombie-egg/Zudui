'use client'

import { useEffect, useRef, useState } from 'react'
import { IconSparkles } from '@tabler/icons-react'
import { toast } from 'sonner'

import { Gate } from '@/components/team/gate'
import { InviteCard } from '@/components/team/invite-card'
import { Shell } from '@/components/team/shell'
import { ME, useTeam } from '@/lib/store'
import { rankInvites } from '@/lib/team'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/registry/new-york-v4/ui/card'

const SPIN_MS = 2600

function Match() {
  const { profile, invites, report } = useTeam()
  const [spinning, setSpinning] = useState(false)
  const [angle, setAngle] = useState(0)
  const [done, setDone] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  if (!profile) return null

  const start = () => {
    if (spinning) return
    setDone(false)
    setSpinning(true)
    setAngle((a) => a + 1440 + Math.floor(Math.random() * 360))
    timer.current = setTimeout(() => {
      setSpinning(false)
      setDone(true)
    }, SPIN_MS)
  }

  const results = rankInvites(
    profile,
    invites.filter((i) => i.author !== ME),
  )

  const onReport = (id: string) => {
    const author = report(id)
    if (author) toast.success(`已举报，${author} 已被封禁，其邀请已下架`)
  }

  return (
    <>
      <Card className='mx-auto w-full max-w-2xl'>
        <CardHeader>
          <CardTitle>一键匹配</CardTitle>
          <CardDescription>转一下球，系统根据你打的标签匹配搭子：兴趣越接近排得越靠前，往下滑匹配度逐渐降低</CardDescription>
        </CardHeader>
        <CardContent className='flex flex-col items-center gap-6'>
          <div className='relative size-48'>
            <div
              className='size-full rounded-full border-4 border-primary/30'
              style={{
                background: 'conic-gradient(var(--primary) 0 25%, var(--accent) 0 50%, var(--primary) 0 75%, var(--accent) 0 100%)',
                transform: `rotate(${angle}deg)`,
                transition: spinning ? `transform ${SPIN_MS}ms cubic-bezier(0.17, 0.67, 0.2, 1)` : 'none',
              }}
            />
            <div className='absolute inset-0 flex items-center justify-center'>
              <div className='flex size-16 items-center justify-center rounded-full border bg-card shadow-sm'>
                <IconSparkles className='size-7 text-primary' />
              </div>
            </div>
            <div className='absolute -top-2 left-1/2 h-0 w-0 -translate-x-1/2 border-x-8 border-t-[14px] border-x-transparent border-t-primary' />
          </div>
          <Button onClick={start} disabled={spinning}>
            {spinning ? '匹配中…' : done ? '再转一次' : '开始匹配'}
          </Button>
        </CardContent>
      </Card>

      {done && (
        <div className='mx-auto flex w-full max-w-2xl flex-col gap-4'>
          {results.length === 0 ? (
            <p className='py-8 text-center text-sm text-muted-foreground'>暂时没有可匹配的搭子，稍后再来看看</p>
          ) : (
            results.map(({ invite, score }, i) => (
              <div key={invite.id} className='flex flex-col gap-1'>
                <span className='text-xs text-muted-foreground'>第 {i + 1} 位</span>
                <InviteCard invite={invite} score={score} onReport={onReport} />
              </div>
            ))
          )}
        </div>
      )}
    </>
  )
}

export default function Page() {
  return (
    <Shell title='一键匹配'>
      <Gate>
        <Match />
      </Gate>
    </Shell>
  )
}
