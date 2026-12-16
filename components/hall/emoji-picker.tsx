'use client'

import { useEffect, useRef, useState } from 'react'
import { IconMoodSmile, IconX } from '@tabler/icons-react'

import { EMOJI_GROUPS } from '@/lib/emoji'

const RECENT_KEY = 'zudui:recent-emoji'
const QUICK = ['👋', '😄', '💗', '👍']

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 16) : []
  } catch {
    return []
  }
}

// 右下角：常用表情一键发送，笑脸按钮打开完整表情库（分类 + 最近使用）
export function EmojiPicker({ onPick }: { onPick: (emoji: string) => void }) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState('recent')
  const [recent, setRecent] = useState<string[]>([])
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const r = readRecent()
    setRecent(r)
    if (!r.length) setTab(EMOJI_GROUPS[0].id)
  }, [])

  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', esc)
    }
  }, [open])

  function pick(e: string) {
    onPick(e)
    const next = [e, ...recent.filter((x) => x !== e)].slice(0, 16)
    setRecent(next)
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next))
    } catch {}
  }

  const tabs = [...(recent.length ? [{ id: 'recent', label: '最近', list: recent }] : []), ...EMOJI_GROUPS]
  const list = tabs.find((t) => t.id === tab)?.list ?? tabs[0].list

  return (
    <div className='hall-emotes' ref={panel} onPointerDown={(e) => e.stopPropagation()}>
      {open && (
        <div className='emoji-panel' role='dialog' aria-label='表情库'>
          <div className='emoji-tabs' role='tablist'>
            {tabs.map((t) => (
              <button key={t.id} type='button' role='tab' aria-selected={t.id === tab} onClick={() => setTab(t.id)}>{t.label}</button>
            ))}
            <button type='button' className='emoji-close' aria-label='关闭表情库' onClick={() => setOpen(false)}><IconX /></button>
          </div>
          <div className='emoji-grid'>
            {list.map((e) => <button key={e} type='button' aria-label={e} onClick={() => pick(e)}>{e}</button>)}
          </div>
        </div>
      )}
      <div className='emoji-quick' role='group' aria-label='常用表情'>
        {QUICK.map((e) => <button key={e} type='button' aria-label={e} onClick={() => pick(e)}>{e}</button>)}
        <button type='button' className='emoji-more' aria-label='打开表情库' aria-expanded={open} onClick={() => setOpen((v) => !v)}><IconMoodSmile /></button>
      </div>
    </div>
  )
}
