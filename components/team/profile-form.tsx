'use client'

import { useState } from 'react'
import { toast } from 'sonner'

import { useTeam } from '@/lib/store'
import type { Profile } from '@/lib/team'
import { Badge } from '@/registry/new-york-v4/ui/badge'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/registry/new-york-v4/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/registry/new-york-v4/ui/field'
import { Input } from '@/registry/new-york-v4/ui/input'

const GENDERS = ['女', '男', '其他']
const MBTIS = ['E人', 'I人']
const ZODIACS = ['白羊座', '金牛座', '双子座', '巨蟹座', '狮子座', '处女座', '天秤座', '天蝎座', '射手座', '摩羯座', '水瓶座', '双鱼座']
const INTERESTS = ['羽毛球', '吉他', '考研', '剧本杀', '冲浪', '跑步', '篮球', '英语口语', '读书', '旅行', '摄影', '健身']
const LANGS = ['中文', '英语', '日语', '韩语', '法语', '德语', '西班牙语']
const LEVELS = ['入门', '初级', '中级', '高级', '母语水平']
const GAMES = ['原神', '王者荣耀', '英雄联盟', '光遇', 'Switch', '蛋仔派对']

function Chips({
  options,
  value,
  onChange,
  single,
}: {
  options: string[]
  value: string[]
  onChange: (v: string[]) => void
  single?: boolean
}) {
  return (
    <div className='flex flex-wrap gap-2'>
      {options.map((o) => {
        const on = value.includes(o)
        return (
          <button
            key={o}
            type='button'
            className='min-h-11 rounded-full px-0.5'
            aria-pressed={on}
            onClick={() => onChange(single ? (on ? [] : [o]) : on ? value.filter((x) => x !== o) : [...value, o])}
          >
            <Badge className='px-3 py-2 text-sm' variant={on ? 'selected' : 'outline'}>{o}</Badge>
          </button>
        )
      })}
    </div>
  )
}

export function ProfileForm({ onSaved }: { onSaved?: () => void }) {
  const { profile, saveProfile } = useTeam()
  const [p, setP] = useState<Profile>(profile ?? { school: '', interests: [], learningLangs: [], games: [] })
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }))

  const submit = async () => {
    if (!p.school.trim()) {
      toast.error('请先填写院校信息，才能进入组队大厅')
      return
    }
    const r = await saveProfile({ ...p, school: p.school.trim() })
    if (!r.ok) {
      toast.error(r.error ?? '保存失败')
      return
    }
    toast.success('标签已保存')
    onSaved?.()
  }

  return (
    <Card className='mx-auto w-full max-w-2xl'>
      <CardHeader>
        <CardTitle>院校与兴趣</CardTitle>
        <CardDescription>填写院校信息后即可进入组队大厅，软标签和语言标签用来展示个性、提高匹配度</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor='school'>学校（必填）</FieldLabel>
            <Input id='school' value={p.school} onChange={(e) => set('school', e.target.value)} placeholder='如：海南大学' />
          </Field>
          <div className='grid gap-4 sm:grid-cols-2'>
            <Field>
              <FieldLabel htmlFor='grade'>年级（选填）</FieldLabel>
              <Input id='grade' value={p.grade ?? ''} onChange={(e) => set('grade', e.target.value)} placeholder='如：大二' />
            </Field>
            <Field>
              <FieldLabel htmlFor='major'>专业（选填）</FieldLabel>
              <Input id='major' value={p.major ?? ''} onChange={(e) => set('major', e.target.value)} placeholder='如：英语' />
            </Field>
          </div>
          <Field>
            <FieldLabel>性别</FieldLabel>
            <Chips single options={GENDERS} value={p.gender ? [p.gender] : []} onChange={(v) => set('gender', v[0])} />
          </Field>
          <Field>
            <FieldLabel>MBTI</FieldLabel>
            <Chips single options={MBTIS} value={p.mbti ? [p.mbti] : []} onChange={(v) => set('mbti', v[0] as Profile['mbti'])} />
          </Field>
          <Field>
            <FieldLabel>星座</FieldLabel>
            <Chips single options={ZODIACS} value={p.zodiac ? [p.zodiac] : []} onChange={(v) => set('zodiac', v[0])} />
          </Field>
          <Field>
            <FieldLabel>兴趣</FieldLabel>
            <Chips options={INTERESTS} value={p.interests} onChange={(v) => set('interests', v)} />
          </Field>
          <Field>
            <FieldLabel>母语</FieldLabel>
            <Chips single options={LANGS} value={p.nativeLang ? [p.nativeLang] : []} onChange={(v) => set('nativeLang', v[0])} />
          </Field>
          <Field>
            <FieldLabel>正在学习的语言</FieldLabel>
            <Chips options={LANGS} value={p.learningLangs} onChange={(v) => set('learningLangs', v)} />
          </Field>
          <Field>
            <FieldLabel>语言熟练度</FieldLabel>
            <Chips single options={LEVELS} value={p.langLevel ? [p.langLevel] : []} onChange={(v) => set('langLevel', v[0])} />
          </Field>
          <Field>
            <FieldLabel>爱玩的游戏</FieldLabel>
            <Chips options={GAMES} value={p.games} onChange={(v) => set('games', v)} />
          </Field>
          <Field>
            <Button type='button' onClick={submit}>保存并进入大厅</Button>
            <FieldDescription className='text-center'>标签仅用于匹配，请勿在任何字段中填写联系方式</FieldDescription>
          </Field>
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
