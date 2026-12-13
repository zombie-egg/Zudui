'use client'

import { Gate } from '@/components/team/gate'
import { FigureEditor } from '@/components/hall/figure-editor'
import { Shell } from '@/components/team/shell'

export default function Page() {
  return (
    <Shell title='自定义形象'>
      <Gate><FigureEditor /></Gate>
    </Shell>
  )
}
