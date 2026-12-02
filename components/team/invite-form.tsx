'use client'

import { useState } from 'react'
import { toast } from 'sonner'

import { useTeam } from '@/lib/store'
import { CATEGORIES, type Category } from '@/lib/team'
import { Badge } from '@/registry/new-york-v4/ui/badge'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/registry/new-york-v4/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/registry/new-york-v4/ui/field'
import { Input } from '@/registry/new-york-v4/ui/input'

export function InviteForm({ onPublished }: { onPublished?: () => void }) {
  const { publish } = useTeam()
  const [category, setCategory] = useState<Category>('语言搭子')
  const [what, setWhat] = useState('')
  const [where, setWhere] = useState('')
  const [when, setWhen] = useState('')
  const [requirement, setRequirement] = useState('')
  const [limit, setLimit] = useState('2')

  const submit = () => {
    const r = publish({ category, what, where, when, requirement, limit: Number(limit) })
    if (!r.ok) {
      toast.error(r.error)
      return
    }
    toast.success('组队邀请已发布')
    setWhat('')
    setWhere('')
    setWhen('')
    setRequirement('')
    onPublished?.()
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>发布组队邀请</CardTitle>
        <CardDescription>按模板填写，邀请里不能留微信号、二维码，联系方式请在私信里再给</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <Field>
            <FieldLabel>搭子类型</FieldLabel>
            <div className='flex flex-wrap gap-2'>
              {CATEGORIES.map((c) => (
                <button key={c} type='button' onClick={() => setCategory(c)}>
                  <Badge variant={category === c ? 'selected' : 'outline'}>{c}</Badge>
                </button>
              ))}
            </div>
          </Field>
          <Field>
            <FieldLabel htmlFor='what'>找什么搭子</FieldLabel>
            <Input id='what' value={what} onChange={(e) => setWhat(e.target.value)} placeholder='如：找个每天早起背单词的搭子' />
          </Field>
          <div className='grid gap-4 sm:grid-cols-2'>
            <Field>
              <FieldLabel htmlFor='where'>期望地点</FieldLabel>
              <Input id='where' value={where} onChange={(e) => setWhere(e.target.value)} placeholder='如：图书馆2楼' />
            </Field>
            <Field>
              <FieldLabel htmlFor='when'>期望时间</FieldLabel>
              <Input id='when' value={when} onChange={(e) => setWhen(e.target.value)} placeholder='如：周末下午' />
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor='req'>对搭子的要求</FieldLabel>
            <Input id='req' value={requirement} onChange={(e) => setRequirement(e.target.value)} placeholder='如：希望是E人 / 英语词汇量四级以上' />
          </Field>
          <Field>
            <FieldLabel htmlFor='limit'>人数上限（含你自己，2-10）</FieldLabel>
            <Input id='limit' type='number' min={2} max={10} value={limit} onChange={(e) => setLimit(e.target.value)} />
          </Field>
          <Field>
            <Button type='button' onClick={submit}>发布邀请</Button>
            <FieldDescription className='text-center'>发广告会被举报并立即封禁</FieldDescription>
          </Field>
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
