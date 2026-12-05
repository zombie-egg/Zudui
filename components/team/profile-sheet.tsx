'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'

import { useTeam } from '@/lib/store'
import { DEFAULT_AVATAR, hasContactInfo, type Profile } from '@/lib/team'
import { Component as SpringElement } from '@/components/ui/spring-element'
import { Avatar, AvatarFallback, AvatarImage } from '@/registry/new-york-v4/ui/avatar'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/registry/new-york-v4/ui/field'
import { Input } from '@/registry/new-york-v4/ui/input'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/registry/new-york-v4/ui/sheet'

// 把上传的图片居中裁成正方形并缩到 160px，存成 JPEG，避免撑爆本地存储
function toAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const size = 160
      const side = Math.min(img.width, img.height)
      const c = document.createElement('canvas')
      c.width = c.height = size
      c.getContext('2d')?.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('bad image'))
    }
    img.src = url
  })
}

const EMPTY: Profile = { school: '', interests: [], learningLangs: [], games: [] }

export function ProfileSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return open ? <ProfileEditor onOpenChange={onOpenChange} /> : null
}

function ProfileEditor({ onOpenChange }: { onOpenChange: (v: boolean) => void }) {
  const { profile, saveProfile } = useTeam()
  const [p, setP] = useState<Profile>(profile ?? EMPTY)
  const fileRef = useRef<HTMLInputElement>(null)

  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }))

  const onFile = async (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('请选择图片文件')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('图片不能超过 10MB')
      return
    }
    try {
      set('avatar', await toAvatar(file))
    } catch {
      toast.error('图片读取失败，换一张试试')
    }
  }

  const submit = async () => {
    if (!p.school.trim()) {
      toast.error('请先填写院校信息，才能进入组队大厅')
      return
    }
    if (hasContactInfo(p.nickname ?? '', p.school, p.grade ?? '', p.major ?? '')) {
      toast.error('个人资料里不能留微信号、QQ、手机号或二维码')
      return
    }
    const r = await saveProfile({ ...p, nickname: p.nickname?.trim(), school: p.school.trim() })
    if (!r.ok) {
      toast.error(r.error ?? '保存失败')
      return
    }
    toast.success('个人资料已保存')
    onOpenChange(false)
  }

  return (
    <Sheet open onOpenChange={onOpenChange}>
      <SheetContent className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>个人资料</SheetTitle>
          <SheetDescription>修改昵称、学校、年级和专业，学校为必填项</SheetDescription>
        </SheetHeader>
        <div className='flex flex-col gap-6 px-4'>
          <div className='flex items-center gap-3'>
            <SpringElement>
              <Avatar className='size-16'>
                <AvatarImage draggable={false} src={p.avatar || DEFAULT_AVATAR} alt='头像' className='object-cover' />
                <AvatarFallback>{(p.nickname || '我').slice(0, 1)}</AvatarFallback>
              </Avatar>
            </SpringElement>
            <div className='flex flex-col items-start gap-1.5'>
              <div className='flex gap-2'>
                <Button type='button' size='sm' variant='secondary' onClick={() => fileRef.current?.click()}>
                  上传头像
                </Button>
                {p.avatar && (
                  <Button type='button' size='sm' variant='ghost' onClick={() => set('avatar', undefined)}>
                    恢复默认
                  </Button>
                )}
              </div>
              <p className='text-xs text-muted-foreground'>{p.avatar ? '自定义头像，保存后生效' : '默认头像，所有人初始一致'}</p>
              <input
                ref={fileRef}
                type='file'
                accept='image/*'
                className='hidden'
                onChange={(e) => {
                  void onFile(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </div>
          </div>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor='nickname'>昵称</FieldLabel>
              <Input id='nickname' value={p.nickname ?? ''} onChange={(e) => set('nickname', e.target.value)} placeholder='如：小林' />
            </Field>
            <Field>
              <FieldLabel htmlFor='ps-school'>学校（必填）</FieldLabel>
              <Input id='ps-school' value={p.school} onChange={(e) => set('school', e.target.value)} placeholder='如：海南大学' />
            </Field>
            <div className='grid grid-cols-2 gap-4'>
              <Field>
                <FieldLabel htmlFor='ps-grade'>年级</FieldLabel>
                <Input id='ps-grade' value={p.grade ?? ''} onChange={(e) => set('grade', e.target.value)} placeholder='如：大二' />
              </Field>
              <Field>
                <FieldLabel htmlFor='ps-major'>专业</FieldLabel>
                <Input id='ps-major' value={p.major ?? ''} onChange={(e) => set('major', e.target.value)} placeholder='如：英语' />
              </Field>
            </div>
            <FieldDescription>
              兴趣、MBTI、语言等更多标签请到 <Link href='/profile' onClick={() => onOpenChange(false)}>我的标签</Link> 里编辑
            </FieldDescription>
          </FieldGroup>
        </div>
        <SheetFooter>
          <Button onClick={submit}>保存</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
