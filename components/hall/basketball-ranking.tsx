import { useEffect, useState } from 'react'
import { IconArrowLeft, IconRefresh } from '@tabler/icons-react'
import { PLAY_STYLES, type PlayStyle } from '@/lib/basketball'
import { ROSTER } from './basketball-roster'
import { post } from '@/lib/auth'
import type { BasketballRanks, RankedPlayer } from '@/lib/server/basketball-ranks'

const percent = (p: RankedPlayer) => Number((100 * p.wins / p.games).toFixed(1)) + '%'

export function BasketballRanking({ back, initial }: { back: () => void; initial: PlayStyle }) {
  const [style, pick] = useState(initial)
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
  const power = sort === 'power'
  const board = sort === 'power' ? ranks?.power[style] : ranks?.[sort]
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
      <button type='button' aria-pressed={power} onClick={() => setSort('power')}>国服战力</button>
    </div>
    {power && <>
      <div className='court-tabs court-picks'>{PLAY_STYLES.map(s =>
        <button key={s} type='button' aria-pressed={style === s} onClick={() => pick(s)}>{ROSTER[s].name}</button>
      )}</div>
      <details><summary>{ROSTER[style].name} · 战力规则</summary>
        <p>每名球员独立从 1000 分起算。指定账号开启加强仍可参与战力结算。任一方开启非计分加强时，双方战力不变。旧战绩不补分。本站每名球员前 10 名且打满 5 场可获国服标记，同分并列。</p>
        <p>同分胜加 20、负减 20。低 200 分赢加 30，高 200 分赢加 10。双方转移分数为 40 ÷ (1 + 10 的「胜方与负方赛前分差 ÷ 400」次方)，四舍五入后限制在 4～36 分，最多扣到 0 分。</p>
      </details>
    </>}
    <p>仅统计按比分决出胜负的真人单挑。人机、训练、平局、退出和掉线均不计入。</p>
    <div role='status' className='court-personal'>
      {!board ? error || '正在加载战绩…' : me
        ? <><strong>{power ? ROSTER[style].name + ' · ' + me.points + ' 分' : '我的排名'} · 第 {me.rank} 名</strong><span>{me.wins} 胜 {me.games - me.wins} 负 · {percent(me)}</span></>
        : power ? ROSTER[style].name + ' · 初始 1000 分 · 暂未上榜' : '暂无个人战绩，完成一场真人单挑即可上榜'}
    </div>
    {board && (board.top.length ? <div className='court-standings' key={power ? style : sort} tabIndex={0}>
      <table>
        <caption>{power ? ROSTER[style].name + '战力' : '累计战绩'} · 前 50 位 · 同值并列</caption>
        <thead><tr><th>排名</th><th>玩家</th>{power ? <><th aria-sort='descending'>战力</th><th>场次</th><th>胜率</th></> : <><th aria-sort={sort === 'wins' ? 'descending' : undefined}>胜场</th><th>总场</th><th aria-sort={sort === 'rate' ? 'descending' : undefined}>胜率</th></>}</tr></thead>
        <tbody>{board.top.map((p, index) => <tr key={index} data-mine={p.mine}>
          <td>{power && p.rank <= 10 && p.games >= 5 ? '国' : ''}{p.rank}</td><td title={p.name}>{p.mine ? '我 · ' : ''}{p.name}</td>
          <td>{power ? p.points : p.wins}</td><td>{p.games}</td><td>{percent(p)}</td>
        </tr>)}</tbody>
      </table>
    </div> : <p>还没有人上榜，邀请同学来打第一场吧！</p>)}
  </div>
}
