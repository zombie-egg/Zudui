'use client'

import { useState } from 'react'
import { toast } from 'sonner'

import { useSettings } from '@/lib/settings'
import { useTeam } from '@/lib/store'
import { hasContactInfo, type Profile } from '@/lib/team'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Checkbox } from '@/registry/new-york-v4/ui/checkbox'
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

export function SettingsSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return open ? <SettingsEditor onOpenChange={onOpenChange} /> : null
}

function SettingsEditor({ onOpenChange }: { onOpenChange: (v: boolean) => void }) {
  const { profile, saveProfile } = useTeam()
  const { settings, update } = useSettings()
  const [nickname, setNickname] = useState(profile?.nickname ?? '')

  const save = async () => {
    if (hasContactInfo(nickname)) {
      toast.error('昵称里不能留微信号、QQ、手机号或二维码')
      return
    }
    const base: Profile = profile ?? { school: '', interests: [], learningLangs: [], games: [] }
    if (!base.school) {
      toast.error('请先在「我的标签」填写学校')
      return
    }
    const r = await saveProfile({ ...base, nickname: nickname.trim() })
    if (!r.ok) {
      toast.error(r.error ?? '保存失败')
      return
    }
    toast.success('设置已保存')
    onOpenChange(false)
  }

  const clearAll = () => {
    try {
      // 账号和邀请都在服务器上，这里只清本机的外观和通知设置，以及旧版本留下的本地数据
      for (const k of ['zudui:v1', 'zudui:shared:v2', 'zudui:profiles:v2', 'zudui:accounts', 'zudui:session', 'zudui:links', 'zudui:links:owner-seeded', 'zudui:settings']) {
        localStorage.removeItem(k)
      }
    } catch {}
    location.reload()
  }

  return (
    <Sheet open onOpenChange={onOpenChange}>
      <SheetContent className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>设置</SheetTitle>
          <SheetDescription>昵称点保存后生效；外观和通知立即生效，只保存在这台设备上</SheetDescription>
        </SheetHeader>
        <div className='flex flex-col gap-6 px-4'>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor='st-nickname'>昵称</FieldLabel>
              <Input id='st-nickname' value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder='如：小林' />
            </Field>
            <Field>
              <FieldLabel>外观</FieldLabel>
              <div className='flex gap-2'>
                <Button type='button' size='sm' variant={settings.theme === 'light' ? 'default' : 'outline'} onClick={() => update({ theme: 'light' })}>
                  浅色
                </Button>
                <Button type='button' size='sm' variant={settings.theme === 'dark' ? 'default' : 'outline'} onClick={() => update({ theme: 'dark' })}>
                  深色
                </Button>
              </div>
            </Field>
            <Field orientation='horizontal'>
              <Checkbox id='st-notify' checked={settings.notify} onCheckedChange={(v) => update({ notify: v === true })} />
              <FieldLabel htmlFor='st-notify'>接收私信和匹配通知</FieldLabel>
            </Field>
            <Field>
              <Button type='button' variant='outline' onClick={clearAll}>
                清除本机数据
              </Button>
              <FieldDescription>只清空这台设备上的外观和通知设置，不影响账号和邀请</FieldDescription>
            </Field>
          </FieldGroup>
        </div>
        <SheetFooter>
          <Button onClick={save}>保存</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
