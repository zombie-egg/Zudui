'use client'

import { Gate } from '@/components/team/gate'
import { HallGame } from '@/components/hall/hall-game'
import { HallCover } from '@/components/hall/hall-cover'

// 首页就是可视化的组队大厅；原来的组队列表在 /lobby
export default function Page() {
  return (
    <main className='hall-page'>
      <h1 className='sr-only'>黎安校际组队大厅</h1>
      <Gate><HallGame /></Gate>
      <HallCover />
    </main>
  )
}
