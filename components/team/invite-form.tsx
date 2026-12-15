'use client'

import { useId, useRef, useState, type FormEvent } from 'react'
import { IconCalendar, IconCheck, IconMinus, IconPlus } from '@tabler/icons-react'
import { toast } from 'sonner'

import { BROWSE_CATEGORIES, CATEGORY_UI } from '@/components/team/categories'
import { MeetingField } from './meeting-field'
import { useTeam } from '@/lib/store'
import { ymd, type Category } from '@/lib/team'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Field, FieldLabel } from '@/registry/new-york-v4/ui/field'
import { Input } from '@/registry/new-york-v4/ui/input'

const QUICK_TIMES = ['本周末', '工作日晚上', '时间可商量']

export function InviteForm({ onPublished, defaultWhere = '', compact = false, defaultCategory = '语言搭子' }: { onPublished?: (where: string) => void; defaultWhere?: string; compact?: boolean; defaultCategory?: Category }) {
  const { publish } = useTeam()
  const id = useId()
  const [category, setCategory] = useState<Category>(defaultCategory)
  const [what, setWhat] = useState('')
  const [where, setWhere] = useState(defaultWhere)
  const [destination, setDestination] = useState('')
  const [when, setWhen] = useState('')
  const [requirement, setRequirement] = useState('')
  const [limit, setLimit] = useState(2)
  const [showCalendar, setShowCalendar] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const errorNotice = useRef<HTMLParagraphElement>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pending) return
    const place = category === '拼车' ? [where.trim() || (destination.trim() ? '待定' : ''), destination.trim()].filter(Boolean).join(' → ') : where
    setPending(true)
    const r = place.length > 40
      ? { ok: false, error: '起点和终点合计最多 37 字，请简化地点名称。' }
      : await publish({ category, what, where: place, when, requirement, limit })
    setPending(false)
    if (!r.ok) {
      setError(r.error ?? '发布失败，请稍后重试。')
      requestAnimationFrame(() => errorNotice.current?.focus())
      return
    }
    toast.success('组队邀请已发布')
    setWhat('')
    setWhere('')
    setDestination('')
    setWhen('')
    setRequirement('')
    setError('')
    onPublished?.(place)
  }

  const tomorrow = () => {
    const date = new Date()
    date.setDate(date.getDate() + 1)
    return `${ymd(date.getTime())} 19:00`
  }

  return (
    <form className='invite-form' data-compact={compact || undefined} onSubmit={submit}>
      <div className='invite-form-fields'>
        <fieldset className='invite-category-field'>
          <legend>搭子类型</legend>
          <div className='invite-form-chips'>
            {BROWSE_CATEGORIES.map((c) => {
              const { icon: Icon, label, tint } = CATEGORY_UI[c]
              return <button key={c} type='button' aria-pressed={category === c} data-tint={tint} onClick={() => setCategory(c)}>
                <Icon aria-hidden='true' />{label}
              </button>
            })}
          </div>
        </fieldset>
        <Field>
          <FieldLabel htmlFor={`${id}-what`}>想约什么？ <span className='form-required'>必填</span></FieldLabel>
          <Input id={`${id}-what`} required maxLength={60} value={what} onChange={(e) => setWhat(e.target.value)} placeholder='例如：周五晚去打羽毛球' />
        </Field>
        <div className='invite-form-row'>
          <Field>
            <FieldLabel htmlFor={`${id}-where`}>{category === '拼车' ? '出发地' : '碰面地点'} <span>选填</span></FieldLabel>
            <Input id={`${id}-where`} maxLength={40} value={where} onChange={(e) => setWhere(e.target.value)} placeholder={category === '拼车' ? '例如：校区北门' : '例如：图书馆二楼'} />
          </Field>
          {category === '拼车' && <Field>
            <FieldLabel htmlFor={`${id}-destination`}>目的地 <span>选填</span></FieldLabel>
            <Input id={`${id}-destination`} maxLength={40} value={destination} onChange={(e) => setDestination(e.target.value)} placeholder='例如：陵水站' />
          </Field>}
        </div>
        <MeetingField value={where} change={setWhere} />
        <Field>
          <FieldLabel htmlFor={`${id}-when`}>什么时候？ <span>选填</span></FieldLabel>
          <div className='invite-form-time'>
            <Input id={`${id}-when`} maxLength={40} value={when} onChange={(e) => setWhen(e.target.value)} placeholder='例如：周五 18:30' />
            <Button type='button' variant='outline' aria-label='打开日期和时间选择器' aria-expanded={showCalendar} aria-controls={`${id}-calendar`} onClick={() => setShowCalendar((visible) => !visible)}>
              <IconCalendar aria-hidden='true' />
            </Button>
          </div>
          {showCalendar && <Input id={`${id}-calendar`} aria-label='选择活动日期和时间' type='datetime-local' value={/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(when) ? when.replace(' ', 'T') : ''} onChange={(e) => setWhen(e.target.value.replace('T', ' '))} />}
          <div className='invite-time-options' aria-label='快捷时间' role='group'>
            <button type='button' onClick={() => setWhen(tomorrow())}>明天 19:00</button>
            {QUICK_TIMES.map((time) => <button key={time} type='button' aria-pressed={when === time} onClick={() => setWhen(time)}>{time}</button>)}
          </div>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-requirement`}>补充说明 <span>选填</span></FieldLabel>
          <textarea id={`${id}-requirement`} rows={2} maxLength={120} value={requirement} onChange={(e) => setRequirement(e.target.value)} placeholder='例如：水平不限，自带球拍。联系方式请在私信里交换。' />
        </Field>
        <div className='invite-limit'>
          <div><strong>组队人数</strong><p id={`${id}-limit-hint`}>含你自己，最多 10 人</p></div>
          <div role='group' aria-label='人数上限' aria-describedby={`${id}-limit-hint`}>
            <Button type='button' size='icon' variant='outline' disabled={limit <= 2} onClick={() => setLimit((n) => n - 1)} aria-label='减少人数'><IconMinus /></Button>
            <output aria-live='polite'>{limit}</output>
            <Button type='button' size='icon' variant='outline' disabled={limit >= 10} onClick={() => setLimit((n) => n + 1)} aria-label='增加人数'><IconPlus /></Button>
          </div>
        </div>
        {error && <p ref={errorNotice} tabIndex={-1} role='alert' className='invite-form-error'>{error}</p>}
      </div>
      <div className='invite-form-submit'>
        <Button type='submit' disabled={pending}><IconCheck aria-hidden='true' />{pending ? '发布中…' : '发布邀请'}</Button>
      </div>
    </form>
  )
}
