import { useEffect, useState } from 'react'
import { IconArrowLeft, IconRefresh } from '@tabler/icons-react'
import { post } from '@/lib/auth'
import type { BasketballRanks, RankedPlayer } from '@/lib/server/basketball-ranks'

const percent = (p: RankedPlayer) => Number((100 * p.wins / p.games).toFixed(1)) + '%'

export function BasketballRanking({ back }: { back: () => void }) {
  const [sort, setSort] = useState<keyof BasketballRanks>('wins')
  const [ranks, setRanks] = useState<BasketballRanks>()
  const [error, setError] = useState('')
  const [request, setRequest] = useState(0)
  useEffect(() => {
    let current = true
    void post('/api/basketball', { type: 'rankings' }).then(result => {
      if (!current) return
      if (result.ok && result.ranks) setRanks(result.ranks as BasketballRanks)
      else setError(result.error || '榜单加载失败')
    })
    return () => { current = false }
  }, [request])
  const board = ranks?.[sort]
  const me = board?.me
  return <div className='court-ranks'>
    <div className='basketball-heading'>
      <button type='button' onClick={back}><IconArrowLeft />返回</button>
      <h3>真人 1v1 排行榜</h3>
      <button type='button' aria-label='刷新排行榜' disabled={!ranks && !error} onClick={() => {
        setRanks(undefined)
        setError('')
        setRequest(v => v + 1)
      }}><IconRefresh /></button>
    </div>
    <div className='court-tabs'>
      <button type='button' aria-pressed={sort === 'wins'} onClick={() => setSort('wins')}>胜场榜</button>
      <button type='button' aria-pressed={sort === 'rate'} onClick={() => setSort('rate')}>胜率榜</button>
    </div>
    <p>仅统计按比分决出胜负的真人单挑。人机、训练、平局、退出和掉线均不计入。</p>
    <div role='status' className='court-personal'>
      {!board ? error || '正在加载战绩…' : me
        ? <><strong>我的排名 · 第 {me.rank} 名</strong><span>{me.wins} 胜 {me.games - me.wins} 负 · {percent(me)}</span></>
        : '暂无个人战绩，完成一场真人单挑即可上榜'}
    </div>
    {board && (board.top.length ? <div className='court-standings' key={sort} tabIndex={0}>
      <table>
        <caption>累计战绩 · 前 50 位 · 同值并列</caption>
        <thead><tr><th>排名</th><th>球员</th><th aria-sort={sort === 'wins' ? 'descending' : undefined}>胜场</th><th>总场</th><th aria-sort={sort === 'rate' ? 'descending' : undefined}>胜率</th></tr></thead>
        <tbody>{board.top.map((p, index) => <tr key={index} data-mine={p.mine}>
          <td>{p.rank}</td><td title={p.name}>{p.mine ? '我 · ' : ''}{p.name}</td>
          <td>{p.wins}</td><td>{p.games}</td><td>{percent(p)}</td>
        </tr>)}</tbody>
      </table>
    </div> : <p>还没有人上榜，邀请同学来打第一场吧！</p>)}
  </div>
}
