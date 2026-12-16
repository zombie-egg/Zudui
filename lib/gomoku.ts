// 五子棋规则（前后端共用）：19×19 棋盘，黑先，横竖斜任意方向连成 5 子及以上即获胜
export const SIZE = 19
export const CELLS = SIZE * SIZE
export const EMPTY_BOARD = '.'.repeat(CELLS)

export type Stone = 'b' | 'w'
export type GameStatus = 'pending' | 'playing' | 'done' | 'declined' | 'cancelled' | 'expired'

export type GameView = {
  id: string
  status: GameStatus
  a: string // 发起人，执黑先手
  b: string // 被邀请人，执白
  board: string // 长度 361，'.' 空，'b' 黑，'w' 白
  turn: string // 轮到谁落子（邮箱）
  winner: string | null
  reason: 'five' | 'resign' | 'timeout' | 'draw' | null
  last: number // 最后一手的位置，-1 表示还没落子
  line: number[] // 获胜的五连位置
  moves: number
  updated: number
  expires: number // 邀请或当前这一手的截止时间
}

const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]] as const

// 落在 i 的这一子是否成五，返回连成的那一串位置
export function fiveAt(board: string, i: number): number[] {
  const c = board[i]
  if (c !== 'b' && c !== 'w') return []
  const x0 = i % SIZE
  const y0 = Math.floor(i / SIZE)
  for (const [dx, dy] of DIRS) {
    const line = [i]
    for (const s of [1, -1]) {
      let x = x0 + dx * s
      let y = y0 + dy * s
      while (x >= 0 && x < SIZE && y >= 0 && y < SIZE && board[y * SIZE + x] === c) {
        line.push(y * SIZE + x)
        x += dx * s
        y += dy * s
      }
    }
    if (line.length >= 5) return line
  }
  return []
}
