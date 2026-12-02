import { IconAlertTriangle } from '@tabler/icons-react'

import { DISCLAIMER } from '@/lib/team'

export function Disclaimer() {
  return (
    <div className='flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground'>
      <IconAlertTriangle className='size-3.5 shrink-0' />
      <p>{DISCLAIMER}</p>
    </div>
  )
}
