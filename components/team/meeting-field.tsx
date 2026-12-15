'use client'

import { meetingPlace, places } from '@/lib/meeting-places'

export function MeetingField({ value, change }: { value: string; change: (v: string) => void }) {
  const place = meetingPlace(value)
  return (
    <div className='flex min-w-0 flex-wrap items-center gap-2'>
      <select className='h-11 max-w-full rounded-lg border bg-background px-2 text-sm font-medium' aria-label='从云游黎安选择碰面地点'
        value='' onChange={e => { if (e.target.value) change(e.target.value) }}>
        <option value='' disabled>选择园区地点</option>
        {places.map(p => <option key={p.title}>{p.title}</option>)}
      </select>
      <span className='flex-1 basis-36 text-xs leading-5 text-muted-foreground' role='status'>
        {place ? '云游黎安 · ' + place.title : value.trim() ? '未识别园区地点，仅在普通大厅展示' : '选填，可补充楼层或门牌'}
      </span>
    </div>
  )
}
