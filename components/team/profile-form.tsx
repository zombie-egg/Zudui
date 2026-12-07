'use client'

import { useId, useRef, useState, type FormEvent } from 'react'
import { IconCamera, IconPlus, IconX } from '@tabler/icons-react'

import { hasBasicProfile, hasCompleteTags, MBTI_TYPES, PROFILE_REQUIREMENTS, ZODIACS } from '@/lib/onboarding'
import { useTeam } from '@/lib/store'
import { DEFAULT_AVATAR, type Profile } from '@/lib/team'
import { Avatar, AvatarFallback, AvatarImage } from '@/registry/new-york-v4/ui/avatar'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/registry/new-york-v4/ui/field'
import { Input } from '@/registry/new-york-v4/ui/input'

const SCHOOLS = ['海南大学', '海南师范大学', '三亚学院']
const SPORTS = ['羽毛球', '跑步', '篮球', '足球', '游泳', '健身', '冲浪']
const LANGS = ['中文', '英语', '日语', '韩语', '法语', '德语', '西班牙语']
const LEVELS = ['入门', '初级', '中级', '高级', '母语水平']
const GAMES = ['原神', '王者荣耀', '英雄联盟', '光遇', 'Switch', '蛋仔派对']
const INTERESTS = ['羽毛球', '吉他', '考研', '剧本杀', '冲浪', '跑步', '篮球', '英语口语', '读书', '旅行', '摄影', '健身']

// 复用资料页原有的 160px 方形头像裁切与 JPEG 压缩规格。
function toAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 160
        const context = canvas.getContext('2d')
        if (!context) throw new Error('Canvas not available')
        const side = Math.min(img.width, img.height)
        context.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 160, 160)
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      } catch (error) {
        reject(error)
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Invalid image'))
    }
    img.src = url
  })
}

function PickField({ label, value, options, onChange, required, empty }: {
  label: string
  value?: string
  options: readonly string[]
  onChange: (value: string) => void
  required?: boolean
  empty?: string
}) {
  const id = useId()
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}{required && '（必填）'}</FieldLabel>
      <select id={id} className='profile-select' required={required} value={value ?? ''} onChange={(event) => onChange(event.target.value)}>
        <option value=''>{empty ?? '请选择'}</option>
        {value && !options.includes(value) && <option value={value}>{value}</option>}
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </Field>
  )
}

function TagField({ label, options = [], value, onChange }: {
  label: string
  options?: readonly string[]
  value: string[]
  onChange: (value: string[]) => void
}) {
  const id = useId()
  const [draft, setDraft] = useState('')
  const toggle = (tag: string) => {
    if (value.includes(tag)) onChange(value.filter((part) => part !== tag))
    else if (value.length < 20) onChange([...value, tag])
  }
  const addDraft = () => {
    const tag = draft.trim()
    if (!tag || value.length >= 20) return
    if (!value.includes(tag)) toggle(tag)
    setDraft('')
  }
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className='profile-chips' role='group' aria-label={label}>
        {[...new Set([...options, ...value])].map((tag) => (
          <button key={tag} type='button' aria-pressed={value.includes(tag)} onClick={() => toggle(tag)}>
            {tag}{value.includes(tag) && <IconX aria-hidden='true' />}
          </button>
        ))}
      </div>
      <div className='flex gap-2'>
        <Input id={id} value={draft} maxLength={20} className='min-w-0' placeholder='输入自定义标签'
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault()
              addDraft()
            }
          }} />
        <Button type='button' variant='outline' disabled={!draft.trim() || value.length >= 20} onClick={addDraft}>
          <IconPlus aria-hidden='true' />添加
        </Button>
      </div>
    </Field>
  )
}

const EMPTY: Profile = { school: '', interests: [], learningLangs: [], games: [] }
type Mode = 'basic' | 'tags' | 'edit' | 'basicEdit'

export function ProfileForm({ mode, onSaved, onSkipped }: { mode: Mode; onSaved: () => void; onSkipped?: () => void }) {
  const { profile, userName, saveProfile } = useTeam()
  const [p, setP] = useState<Profile>(() => ({ ...(profile ?? EMPTY), nickname: profile?.nickname ?? userName }))
  const [pending, setPending] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const id = useId()
  const showBasic = mode !== 'tags'
  const showTags = mode === 'tags' || mode === 'edit'
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => setP((previous) => ({ ...previous, [key]: value }))

  async function selectAvatar(file?: File) {
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024) {
      setError('请选择 10 MB 以内的图片。')
      return
    }
    setError('')
    setUploading(true)
    try {
      set('avatar', await toAvatar(file))
    } catch {
      setError('图片读取失败，请换一张图片。')
    } finally {
      setUploading(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || uploading) return
    if (!hasBasicProfile(p)) {
      setError(PROFILE_REQUIREMENTS.basic.message)
      return
    }
    if (mode === 'tags' && !hasCompleteTags(p)) {
      setError('请补全 8 项个人标签后保存。也可以先跳过，稍后再完善。')
      return
    }
    setPending(true)
    setError('')
    const result = await saveProfile({ ...p, tagOnboardingDone: mode === 'tags' ? true : p.tagOnboardingDone })
    setPending(false)
    if (result.ok) onSaved()
    else setError(result.error ?? '保存失败，请稍后再试。')
  }

  async function skip() {
    if (pending || !profile) return
    setPending(true)
    setError('')
    const result = await saveProfile({ ...profile, tagOnboardingDone: true })
    setPending(false)
    if (result.ok) onSkipped?.()
    else setError(result.error ?? '暂时无法跳过，请稍后再试。')
  }

  return (
    <form className='profile-form' onSubmit={submit}>
      <fieldset disabled={pending} className='grid min-w-0 gap-6'>
        {showBasic && (
          <FieldGroup>
            {mode === 'edit' && <h2 className='profile-section-title'>基础资料</h2>}
            <div className='flex flex-wrap items-center gap-3'>
              <Avatar className='size-16'>
                <AvatarImage src={p.avatar || DEFAULT_AVATAR} alt='' className='object-cover' />
                <AvatarFallback>{(p.nickname || '我').slice(0, 1)}</AvatarFallback>
              </Avatar>
              <div className='flex flex-wrap gap-2'>
                <Button type='button' variant='outline' onClick={() => fileInput.current?.click()} disabled={uploading}>
                  <IconCamera aria-hidden='true' />{uploading ? '读取图片…' : '上传头像'}
                </Button>
                {p.avatar && p.avatar !== DEFAULT_AVATAR && (
                  <Button type='button' variant='ghost' onClick={() => set('avatar', DEFAULT_AVATAR)}>恢复默认</Button>
                )}
              </div>
              <input ref={fileInput} type='file' accept='image/*' className='hidden' onChange={(event) => {
                void selectAvatar(event.target.files?.[0])
                event.target.value = ''
              }} />
            </div>
            <Field>
              <FieldLabel htmlFor={id + '-nickname'}>昵称（必填）</FieldLabel>
              <Input id={id + '-nickname'} required maxLength={30} value={p.nickname ?? ''} onChange={(event) => set('nickname', event.target.value)} />
            </Field>
            <div className='grid gap-4 sm:grid-cols-2'>
              <Field>
                <FieldLabel htmlFor={id + '-school'}>学校（必填）</FieldLabel>
                <Input id={id + '-school'} list={id + '-schools'} required maxLength={30} value={p.school} placeholder='搜索或输入学校' onChange={(event) => set('school', event.target.value)} />
                <datalist id={id + '-schools'}>{SCHOOLS.map((school) => <option value={school} key={school} />)}</datalist>
              </Field>
              <Field>
                <FieldLabel htmlFor={id + '-class'}>班级（必填）</FieldLabel>
                <Input id={id + '-class'} required maxLength={30} value={p.className ?? ''} placeholder='如：英语 2 班' onChange={(event) => set('className', event.target.value)} />
              </Field>
            </div>
            <div className='grid gap-4 sm:grid-cols-2'>
              <Field>
                <FieldLabel htmlFor={id + '-grade'}>年级（必填）</FieldLabel>
                <Input id={id + '-grade'} required maxLength={30} value={p.grade ?? ''} onChange={(event) => set('grade', event.target.value)} placeholder='如：大二' />
              </Field>
              <Field>
                <FieldLabel htmlFor={id + '-major'}>专业（选填）</FieldLabel>
                <Input id={id + '-major'} maxLength={30} value={p.major ?? ''} onChange={(event) => set('major', event.target.value)} placeholder='如：英语' />
              </Field>
            </div>
          </FieldGroup>
        )}

        {showTags && (
          <FieldGroup className={showBasic ? 'border-t pt-6' : ''}>
            {showBasic && <h2 className='profile-section-title'>个人标签</h2>}
            <div className='grid gap-4 sm:grid-cols-2'>
              <PickField label='MBTI' value={p.mbti} options={MBTI_TYPES} empty='请选择 16 型人格' onChange={(value) => set('mbti', value ? value as Profile['mbti'] : undefined)} />
              <PickField label='星座' value={p.zodiac} options={ZODIACS} onChange={(value) => set('zodiac', value)} />
            </div>
            <TagField label='喜欢的歌手' value={p.singers ?? []} onChange={(value) => set('singers', value)} />
            <TagField label='喜欢的运动' options={SPORTS} value={p.sports ?? []} onChange={(value) => set('sports', value)} />
            <TagField label='喜欢的游戏' options={GAMES} value={p.games} onChange={(value) => set('games', value)} />
            <Field>
              <FieldLabel htmlFor={id + '-activities'}>喜欢做的事</FieldLabel>
              <Input id={id + '-activities'} className='profile-underline' maxLength={120} placeholder='如：逛书店、做手账、周末拍照' value={p.activities ?? ''} onChange={(event) => set('activities', event.target.value)} />
            </Field>
            <Field>
              <FieldLabel htmlFor={id + '-native'}>母语</FieldLabel>
              <Input id={id + '-native'} list={id + '-languages'} maxLength={30} value={p.nativeLang ?? ''} placeholder='选择或输入语言' onChange={(event) => set('nativeLang', event.target.value)} />
              <datalist id={id + '-languages'}>{LANGS.map((lang) => <option value={lang} key={lang} />)}</datalist>
            </Field>
            <TagField label='正在学习的语言' options={LANGS} value={p.learningLangs} onChange={(value) => set('learningLangs', value)} />
          </FieldGroup>
        )}

        {mode === 'edit' && (
          <details className='border-t pt-4'>
            <summary className='cursor-pointer text-sm font-semibold'>其他资料</summary>
            <FieldGroup className='pt-4'>
              <PickField label='性别' options={['女', '男', '其他']} value={p.gender} onChange={(value) => set('gender', value)} />
              <TagField label='兴趣' options={INTERESTS} value={p.interests} onChange={(value) => set('interests', value)} />
              <PickField label='语言熟练度' options={LEVELS} value={p.langLevel} onChange={(value) => set('langLevel', value)} />
            </FieldGroup>
          </details>
        )}

        {error && <p role='alert' className='rounded-lg border border-destructive/25 px-3 py-2 text-sm text-destructive'>{error}</p>}
        <div className='profile-form-actions'>
          {mode === 'tags' && <Button type='button' variant='outline' onClick={skip}>跳过</Button>}
          <Button type='submit' disabled={uploading || pending}>
            {pending ? '正在保存…' : mode === 'basic' ? '保存并继续' : mode === 'tags' ? '保存并进入我的' : '保存修改'}
          </Button>
        </div>
        <FieldDescription className='text-sm'>请勿在资料里填写联系方式。</FieldDescription>
      </fieldset>
    </form>
  )
}
