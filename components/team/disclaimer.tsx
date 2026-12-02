import { IconAlertTriangle } from '@tabler/icons-react'

import { DISCLAIMER } from '@/lib/team'

export function Disclaimer() {
  return (
    <div className='flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm'>
      <IconAlertTriangle className='mt-0.5 size-4 shrink-0 text-primary' />
      <p>{DISCLAIMER}</p>
    </div>
  )
}
