import type { Court } from '../../lib/basketball'

export type CourtCue = 'man' | 'what' | 'out' | 'steal'

// 联机只消费服务器确认的事件。帧数、轮询间隔和本地预测都不影响播报次数。
export class CourtCues {
  private turnover = 0
  private shot = 0
  private block = 0
  private ended = false
  private lastWhat = -Infinity
  private lastOut = -Infinity

  read(c: Court, now: number): CourtCue | undefined {
    const duel = c.mode === 'duel'
    const event = c.interception
    if (c.finished) {
      if (this.ended) return
      this.ended = true
      if ((c.players[0].style === 'kobe' || (duel && c.players[1].style === 'kobe')) &&
          now - this.lastOut > 2400) return 'out'
      return
    }
    if (event && event.seq > this.turnover) {
      this.turnover = event.seq
      if (event.left > 0) return event.kind === 'elbow' ? 'man' : 'steal'
    }
    if (!c.ball) return
    if (duel && c.result === 'blocked' && c.attempts > this.block) {
      this.block = c.attempts
      if (c.players[c.turn === 0 ? 1 : 0].style === 'kobe') return 'man'
    }
    if (c.players[c.turn].style !== 'kobe' || c.result === 'blocked') return
    // 首次出手播问句，连续练投时把下一次命中留给收尾句，避免每球连播。
    if (c.attempts > this.shot) {
      this.shot = c.attempts
      if (now - this.lastWhat >= 6500 && now - this.lastOut >= 2800) {
        this.lastWhat = now
        return 'what'
      }
    }
    if (c.ball.made && now - this.lastWhat > 2000 && now - this.lastOut > 6500) {
      this.lastOut = now
      return 'out'
    }
  }
}
