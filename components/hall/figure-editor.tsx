'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { IconArrowsShuffle, IconDoorEnter } from '@tabler/icons-react'
import { toast } from 'sonner'

import { post } from '@/lib/auth'
import {
  ACCESSORIES, BAGS, BEARDS, CLOTH_COLORS, EYES, GENDERS, HAIR_COLORS, PANTS, SHOES, SKINS, SKIRTS, TOPS,
  defaultFigure, fitHair, hairsFor, isSkirt, type Figure,
} from '@/lib/figure'
import { useTeam } from '@/lib/store'
import { Button } from '@/registry/new-york-v4/ui/button'
import { FigurePreview } from './figure-preview'

// 读取自己的形象：null 表示还没设置（大厅里显示为小灰人）
export function useMyFigure() {
  const { userId } = useTeam()
  const [state, setState] = useState<{ user: string; figure: Figure | null; loaded: boolean }>({ user: '', figure: null, loaded: false })
  useEffect(() => {
    if (!userId) return
    let alive = true
    fetch('/api/figure', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => alive && setState({ user: userId, figure: j.figure ?? null, loaded: true }))
      .catch(() => alive && setState({ user: userId, figure: null, loaded: true }))
    return () => { alive = false }
  }, [userId])
  return state.user === userId ? state : { user: userId, figure: null, loaded: false }
}

type Tab = 'gender' | 'face' | 'hair' | 'top' | 'bottom' | 'shoes' | 'acc'

function Options<T extends string>({ label, items, value, onChange }: { label: string; items: readonly { id: T; label: string }[]; value: string; onChange: (id: T) => void }) {
  return (
    <div className='figure-options' role='radiogroup' aria-label={label}>
      {items.map((it) => (
        <button key={it.id} type='button' role='radio' aria-checked={value === it.id} onClick={() => onChange(it.id)}>{it.label}</button>
      ))}
    </div>
  )
}

function Swatches({ label, items, value, onChange }: { label: string; items: readonly { id: string; label: string; color: string }[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className='figure-swatches' role='radiogroup' aria-label={label}>
      {items.map((it) => (
        <button key={it.id} type='button' role='radio' aria-checked={value === it.id} aria-label={it.label} title={it.label} style={{ background: it.color }} onClick={() => onChange(it.id)} />
      ))}
    </div>
  )
}

const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]

/** compact：嵌在大厅「我的」侧栏里，保存后留在大厅 */
export function FigureEditor({ compact = false }: { compact?: boolean }) {
  const router = useRouter()
  const { profile } = useTeam()
  const mine = useMyFigure()
  const [draft, setDraft] = useState<Figure | null>(null)
  const [tab, setTab] = useState<Tab>('gender')
  const [saving, setSaving] = useState(false)
  const f = draft ?? mine.figure ?? defaultFigure(profile?.gender)
  const set = <K extends keyof Figure>(k: K, v: Figure[K]) => setDraft({ ...f, [k]: v })

  function setGender(g: Figure['gender']) {
    // 换成男生时裙子换回裤子；发型换成对应性别里最接近的一款，女生不留胡子
    setDraft({
      ...f, gender: g, bottom: g === '男' && isSkirt(f.bottom) ? 'jeans' : f.bottom,
      hair: fitHair(g, f.hair) as Figure['hair'], beard: g === '女' ? 'none' : f.beard,
    })
  }

  function shuffle() {
    const bottoms = f.gender === '女' ? [...PANTS, ...SKIRTS] : PANTS
    setDraft({
      ...f,
      eyes: pick(EYES).id, hair: pick(hairsFor(f.gender)).id,
      beard: f.gender === '女' || Math.random() < 0.6 ? 'none' : pick(BEARDS).id, hairColor: pick(HAIR_COLORS).id, top: pick(TOPS).id, topColor: pick(CLOTH_COLORS).id,
      bottom: pick(bottoms).id, bottomColor: pick(CLOTH_COLORS).id, shoes: pick(SHOES).id, shoesColor: pick(CLOTH_COLORS).id,
      accessory: Math.random() < 0.5 ? 'none' : pick(ACCESSORIES).id, bag: Math.random() < 0.5 ? 'none' : pick(BAGS).id, accColor: pick(CLOTH_COLORS).id,
    })
  }

  async function save(enter: boolean) {
    setSaving(true)
    const r = await post('/api/figure', f)
    setSaving(false)
    if (!r.ok) {
      toast.error(r.error ?? '保存失败，请稍后再试')
      return
    }
    toast.success(compact ? '形象已保存，大厅里马上换装' : '形象已保存')
    if (enter) router.push('/')
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'gender', label: '性别' }, { id: 'face', label: '脸 · 肤色' }, { id: 'hair', label: f.gender === '男' ? '发型 · 胡子' : '发型' },
    { id: 'top', label: '上衣' }, { id: 'bottom', label: f.gender === '女' ? '裤子/裙子' : '裤子' }, { id: 'shoes', label: '鞋子' },
    { id: 'acc', label: '配饰' },
  ]

  return (
    <div className='figure-editor' data-compact={compact || undefined}>
      <div className='figure-stage'>
        <FigurePreview figure={f} />
        <button type='button' className='figure-shuffle' onClick={shuffle}><IconArrowsShuffle aria-hidden='true' />随机搭配</button>
        {mine.loaded && !mine.figure && !draft && <p className='figure-stage-note'>还没有保存形象，大厅里你会显示为小灰人</p>}
      </div>

      <div className='figure-panel'>
        <div className='figure-tabs' role='tablist' aria-label='形象部位'>
          {tabs.map((t) => <button key={t.id} type='button' role='tab' aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>)}
        </div>
        <div className='figure-body' role='tabpanel'>
          {tab === 'gender' && <>
            <h3>性别</h3>
            <Options label='性别' items={GENDERS.map((g) => ({ id: g, label: g === '女' ? '女生' : '男生' }))} value={f.gender} onChange={setGender} />
            <p className='figure-hint'>女生可以额外选择裙子。</p>
          </>}
          {tab === 'face' && <>
            <h3>眼睛</h3>
            <Options label='眼睛' items={EYES} value={f.eyes} onChange={(v) => set('eyes', v)} />
            <h3>肤色</h3>
            <Swatches label='肤色' items={SKINS} value={f.skin} onChange={(v) => set('skin', v as Figure['skin'])} />
          </>}
          {tab === 'hair' && <>
            <h3>发型</h3>
            <Options label='发型' items={hairsFor(f.gender)} value={f.hair} onChange={(v) => set('hair', v)} />
            <h3>发色</h3>
            <Swatches label='发色' items={HAIR_COLORS} value={f.hairColor} onChange={(v) => set('hairColor', v as Figure['hairColor'])} />
            {f.gender === '男' && <>
              <h3>胡子</h3>
              <Options label='胡子' items={BEARDS} value={f.beard} onChange={(v) => set('beard', v)} />
              <p className='figure-hint'>胡子颜色跟随发色。</p>
            </>}
          </>}
          {tab === 'top' && <>
            <h3>款式</h3>
            <Options label='上衣款式' items={TOPS} value={f.top} onChange={(v) => set('top', v)} />
            <h3>颜色</h3>
            <Swatches label='上衣颜色' items={CLOTH_COLORS} value={f.topColor} onChange={(v) => set('topColor', v as Figure['topColor'])} />
          </>}
          {tab === 'bottom' && <>
            <h3>裤子</h3>
            <Options label='裤子款式' items={PANTS} value={f.bottom} onChange={(v) => set('bottom', v)} />
            {f.gender === '女' && <>
              <h3>裙子</h3>
              <Options label='裙子款式' items={SKIRTS} value={f.bottom} onChange={(v) => set('bottom', v)} />
            </>}
            <h3>颜色</h3>
            <Swatches label='下装颜色' items={CLOTH_COLORS} value={f.bottomColor} onChange={(v) => set('bottomColor', v as Figure['bottomColor'])} />
          </>}
          {tab === 'shoes' && <>
            <h3>款式</h3>
            <Options label='鞋子款式' items={SHOES} value={f.shoes} onChange={(v) => set('shoes', v)} />
            <h3>颜色</h3>
            <Swatches label='鞋子颜色' items={CLOTH_COLORS} value={f.shoesColor} onChange={(v) => set('shoesColor', v as Figure['shoesColor'])} />
          </>}
          {tab === 'acc' && <>
            <h3>头饰与眼镜</h3>
            <Options label='头饰' items={ACCESSORIES} value={f.accessory} onChange={(v) => set('accessory', v)} />
            <h3>包包</h3>
            <Options label='包包' items={BAGS} value={f.bag} onChange={(v) => set('bag', v)} />
            <h3>配饰颜色</h3>
            <Swatches label='配饰颜色' items={CLOTH_COLORS} value={f.accColor} onChange={(v) => set('accColor', v as Figure['accColor'])} />
          </>}
        </div>
        <div className='figure-actions'>
          {compact
            ? <Button className='col-span-2' disabled={saving} onClick={() => save(false)}>{saving ? '保存中…' : '保存形象'}</Button>
            : <>
              <Button variant='outline' disabled={saving} onClick={() => save(false)}>{saving ? '保存中…' : '保存形象'}</Button>
              <Button disabled={saving} onClick={() => save(true)}><IconDoorEnter />保存并进入大厅</Button>
            </>}
        </div>
      </div>
    </div>
  )
}

// 「我的」页面里的形象卡片
export function FigureCard() {
  const { figure, loaded } = useMyFigure()
  return (
    <section className='figure-card' aria-labelledby='figure-card-title'>
      <FigurePreview figure={loaded ? figure : null} className='figure-card-preview' />
      <div className='figure-card-text'>
        <h2 id='figure-card-title'>我的大厅形象</h2>
        <p>{!loaded ? '正在读取…' : figure ? '在 2.5D 组队大厅里，同学们会看到这个形象。' : '还没有设置形象，在大厅里会显示为小灰人。'}</p>
        <div className='flex flex-wrap gap-2'>
          <Button asChild size='sm'><Link href='/figure'>{figure ? '修改形象' : '自定义形象'}</Link></Button>
          <Button asChild size='sm' variant='outline'><Link href='/'>进入大厅</Link></Button>
        </div>
      </div>
    </section>
  )
}
