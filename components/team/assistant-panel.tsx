'use client'

import { useEffect, useRef, useState } from 'react'
import { IconSend2, IconSparkles } from '@tabler/icons-react'
import { toast } from 'sonner'

import { InviteCard } from '@/components/team/invite-card'
import { post } from '@/lib/auth'
import type { NewInvite } from '@/lib/actions'
import { useTeam } from '@/lib/store'
import { CATEGORIES } from '@/lib/team'
import { Badge } from '@/registry/new-york-v4/ui/badge'
import { Button } from '@/registry/new-york-v4/ui/button'
import { Input } from '@/registry/new-york-v4/ui/input'

type Turn = { role: 'user' | 'assistant'; content: string; inviteIds?: string[]; draft?: NewInvite | null; published?: boolean }

const EXAMPLES = ['帮我找周末一起打羽毛球的搭子', '有没有海南大学练英语口语的搭子？', '帮我发布一个找考研搭子的邀请，每天早上图书馆', '怎么切换账号？']

// AI 起草的邀请：用户可以在这里改字段，点「确认发布」后才真正发布
function DraftCard({ draft, published, onPublished }: { draft: NewInvite; published?: boolean; onPublished: () => void }) {
  const { publish } = useTeam()
  const [d, setD] = useState(draft)
  const [pending, setPending] = useState(false)
  const set = <K extends keyof NewInvite>(k: K, v: NewInvite[K]) => setD((x) => ({ ...x, [k]: v }))

  const submit = async () => {
    if (pending) return
    setPending(true)
    const r = await publish({ ...d, limit: Number(d.limit) || 2 })
    setPending(false)
    if (!r.ok) {
      toast.error(r.error)
      return
    }
    toast.success('组队邀请已发布')
    onPublished()
  }

  return (
    <div className='flex flex-col gap-2 rounded-lg border bg-secondary p-3 text-xs text-secondary-foreground'>
      <span className='font-medium'>邀请草稿{published ? '（已发布）' : '，确认无误后发布'}</span>
      <div className='flex flex-wrap gap-1'>
        {CATEGORIES.map((c) => (
          <button key={c} type='button' disabled={published} onClick={() => set('category', c)}>
            <Badge variant={d.category === c ? 'selected' : 'outline'}>{c}</Badge>
          </button>
        ))}
      </div>
      {(
        [
          ['what', '找什么搭子'],
          ['where', '期望地点'],
          ['when', '期望时间'],
          ['requirement', '对搭子的要求'],
        ] as const
      ).map(([k, label]) => (
        <label key={k} className='flex items-center gap-2'>
          <span className='w-20 shrink-0 text-muted-foreground'>{label}</span>
          <Input className='h-8 text-xs' value={d[k]} disabled={published} onChange={(e) => set(k, e.target.value)} />
        </label>
      ))}
      <label className='flex items-center gap-2'>
        <span className='w-20 shrink-0 text-muted-foreground'>人数上限</span>
        <Input className='h-8 w-20 text-xs' type='number' min={2} max={10} value={d.limit ?? 2} disabled={published} onChange={(e) => set('limit', Number(e.target.value))} />
      </label>
      {!published && (
        <Button size='sm' className='mt-1 w-fit' onClick={submit} disabled={pending}>
          确认发布
        </Button>
      )}
    </div>
  )
}

export function AssistantPanel() {
  const { invites, signedIn, profile } = useTeam()
  const [turns, setTurns] = useState<Turn[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }), [turns.length, busy])

  const ask = async (q: string) => {
    const content = q.trim()
    if (!content || busy) return
    const next: Turn[] = [...turns, { role: 'user', content }]
    setTurns(next)
    setText('')
    setBusy(true)
    const r = await post('/api/assistant', { messages: next.slice(-12).map(({ role, content }) => ({ role, content })) })
    setBusy(false)
    if (!r.ok) {
      setTurns((t) => [...t, { role: 'assistant', content: r.error ?? 'AI 助手暂时不可用，请稍后再试' }])
      return
    }
    setTurns((t) => [
      ...t,
      { role: 'assistant', content: String(r.reply ?? ''), inviteIds: (r.inviteIds as string[]) ?? [], draft: (r.draft as NewInvite | null) ?? null },
    ])
  }

  if (!signedIn) return <p className='py-6 text-center text-sm text-muted-foreground'>登录后就可以让 AI 助手帮你找搭子、发邀请</p>

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3'>
      <div className='flex flex-1 flex-col gap-3'>
        {turns.length === 0 && (
          <div className='flex flex-col gap-3 rounded-lg border bg-muted/30 p-3 text-sm'>
            <p className='flex items-center gap-1.5 font-medium'>
              <IconSparkles className='size-4 text-primary' /> 说说你想找什么样的搭子
            </p>
            <p className='text-xs text-muted-foreground'>
              我会按你的需求{profile?.school ? '和标签' : ''}检索组队邀请，也可以帮你起草邀请，或者回答平台的使用问题。
            </p>
            <div className='flex flex-wrap gap-1.5'>
              {EXAMPLES.map((e) => (
                <button key={e} type='button' onClick={() => ask(e)}>
                  <Badge variant='outline' className='font-normal'>{e}</Badge>
                </button>
              ))}
            </div>
          </div>
        )}
        {turns.map((t, i) =>
          t.role === 'user' ? (
            <div key={i} className='ml-auto max-w-[85%] rounded-lg bg-neutral-200 px-3 py-2 text-sm whitespace-pre-wrap dark:bg-neutral-700'>
              {t.content}
            </div>
          ) : (
            <div key={i} className='flex flex-col gap-2'>
              <div className='max-w-[95%] rounded-lg border px-3 py-2 text-sm whitespace-pre-wrap'>{t.content}</div>
              {t.inviteIds
                ?.map((id) => invites.find((x) => x.id === id))
                .filter((x) => !!x)
                .map((inv) => <InviteCard key={inv.id} invite={inv} />)}
              {t.draft && (
                <DraftCard
                  draft={t.draft}
                  published={t.published}
                  onPublished={() => setTurns((all) => all.map((x, k) => (k === i ? { ...x, published: true } : x)))}
                />
              )}
            </div>
          ),
        )}
        {busy && <div className='w-fit animate-pulse rounded-lg border px-3 py-2 text-sm text-muted-foreground'>正在帮你查找…</div>}
        <div ref={end} />
      </div>
      <form
        className='sticky bottom-0 flex gap-2 bg-background pt-2 pb-1'
        onSubmit={(e) => {
          e.preventDefault()
          void ask(text)
        }}
      >
        <Input value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder='如：找个周末去冲浪的搭子' disabled={busy} />
        <Button type='submit' size='icon' disabled={busy || !text.trim()}>
          <IconSend2 />
          <span className='sr-only'>发送</span>
        </Button>
      </form>
      <p className='text-center text-[11px] text-muted-foreground'>AI 回答仅供参考，发布前请确认草稿内容</p>
    </div>
  )
}
