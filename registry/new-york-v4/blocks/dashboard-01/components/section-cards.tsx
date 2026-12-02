'use client'

import { IconTrendingDown, IconTrendingUp } from '@tabler/icons-react'

import { useTeam } from '@/lib/store'
import { Badge } from '@/registry/new-york-v4/ui/badge'
import { Card, CardAction, CardDescription, CardFooter, CardHeader, CardTitle } from '@/registry/new-york-v4/ui/card'

// 四张数据卡片都由真实的邀请、用户和加入记录实时算出
export function SectionCards() {
  const { stats: s } = useTeam()
  const cards = [
    {
      label: '组队邀请总数',
      value: String(s.total),
      delta: `今日 +${s.today}`,
      up: s.today > 0,
      title: `近 7 天新增 ${s.recent} 条邀请`,
      desc: `其中招募中 ${s.open} 条`,
    },
    {
      label: '已打标签用户',
      value: String(s.userCount),
      delta: '已填学校',
      up: true,
      title: '填写院校后才能进入大厅',
      desc: '标签用于一键匹配',
    },
    {
      label: '已匹配搭子',
      value: String(s.matched),
      delta: `${s.full} 条已满员`,
      up: s.matched > 0,
      title: '成功加入邀请的搭子人数',
      desc: '包含演示号之间的加入记录',
    },
    {
      label: '匹配成功率',
      value: `${s.rate}%`,
      delta: `${s.withMatch}/${s.total}`,
      up: s.rate >= 50,
      title: '至少有一人加入的邀请占比',
      desc: '加入后状态自动更新',
    },
  ]
  return (
    <div className='grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 dark:*:data-[slot=card]:bg-card'>
      {cards.map((c) => {
        const Trend = c.up ? IconTrendingUp : IconTrendingDown
        return (
          <Card key={c.label} className='@container/card'>
            <CardHeader>
              <CardDescription>{c.label}</CardDescription>
              <CardTitle className='text-2xl font-semibold tabular-nums @[250px]/card:text-3xl'>{c.value}</CardTitle>
              <CardAction>
                <Badge variant='outline'>
                  <Trend />
                  {c.delta}
                </Badge>
              </CardAction>
            </CardHeader>
            <CardFooter className='flex-col items-start gap-1.5 text-sm'>
              <div className='line-clamp-1 flex gap-2 font-medium'>
                {c.title} <Trend className='size-4' />
              </div>
              <div className='text-muted-foreground'>{c.desc}</div>
            </CardFooter>
          </Card>
        )
      })}
    </div>
  )
}
