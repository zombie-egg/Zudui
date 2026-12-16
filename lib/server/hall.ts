import { FigureSchema, type Figure, type HallPlayer } from '../figure'
import { ALL_PLACES, inside, roomAt, spawnOf } from '../hall-zones'
import { chooseSpawn } from '../hall-spawn'
import { places } from '../meeting-places'
import { avatarUrl } from './avatar'
import { allNames, allProfiles, bump, getDb, readShared, tx, version } from './db'

// 形象与大厅位置单独存表，不改动原有的 profiles 数据结构
let ready = false
function db() {
  const d = getDb()
  if (!ready) {
    d.exec(`
      CREATE TABLE IF NOT EXISTS figures (email TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS presence (email TEXT PRIMARY KEY, x REAL NOT NULL, z REAL NOT NULL, dir REAL NOT NULL, emote TEXT, emote_at INTEGER, at INTEGER NOT NULL);
    `)
    ready = true
  }
  return d
}

export const ONLINE_MS = 12_000

export function getFigure(email: string): Figure | null {
  const r = db().prepare('SELECT data FROM figures WHERE email = ?').get(email) as { data: string } | undefined
  if (!r) return null
  const p = FigureSchema.safeParse(JSON.parse(r.data))
  return p.success ? p.data : null
}

export function saveFigure(email: string, f: Figure) {
  db().prepare('INSERT INTO figures (email, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(email) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at')
    .run(email, JSON.stringify(f), Date.now())
  bump()
}

export function savePresence(email: string, x: number, z: number, dir: number, emote?: string) {
  const now = Date.now()
  db().prepare(`INSERT INTO presence (email, x, z, dir, emote, emote_at, at) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET x = excluded.x, z = excluded.z, dir = excluded.dir, at = excluded.at,
    emote = COALESCE(excluded.emote, presence.emote), emote_at = COALESCE(excluded.emote_at, presence.emote_at)`)
    .run(email, x, z, dir, emote ?? null, emote ? now : null, now)
}

export function presenceAt(email: string): number {
  const r = db().prepare('SELECT at FROM presence WHERE email = ?').get(email) as { at: number } | undefined
  return r?.at ?? 0
}

export function leaveHall(email: string) {
  db().prepare('UPDATE presence SET at = 0 WHERE email = ?').run(email)
}

// 离线用户按账号哈希散落在各个场所里的固定位置，每次进入看到的布局一致
function homeSpot(id: string) {
  let h = 2166136261
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const r1 = ((h >>> 0) % 1000) / 1000
  const r2 = ((h >>> 10) % 1000) / 1000
  const r3 = ((h >>> 20) % 628) / 100
  const place = ALL_PLACES[(h >>> 4) % ALL_PLACES.length]
  return { x: place.x + (r1 - 0.5) * 10, z: place.z + (r2 - 0.5) * 9, dir: r3 }
}

type Row = { email: string; x: number; z: number; dir: number; emote: string | null; emote_at: number | null; at: number }

function activeOthers(me: string, banned: Set<string>, now: number) {
  const rows = db().prepare('SELECT * FROM presence WHERE at > ? AND email <> ?').all(now - ONLINE_MS, me) as Row[]
  return rows.filter(p => !banned.has(p.email))
}

export function enterHall(me: string, scene?: number) {
  const place = places.find(p => p.scenes[0][0] === scene)
  // 先取得写锁再计数，让下一个进入者能看到本次分配。
  tx(() => {
    const spot = place
      ? (place.room ? inside(place.room) : spawnOf(place.zone))
      : chooseSpawn(activeOthers(me, new Set(readShared().banned), Date.now()))
    savePresence(me, spot.x, spot.z, Math.PI / 4)
  })
}

// 名册未变时只同步在线状态、同一场景内的坐标和短时表情。
export function hallMotion(me: string, x: number, z: number, banned: string[]) {
  const now = Date.now()
  const room = roomAt(x, z)
  const emotes: HallSnapshot['emotes'] = []
  const motion = activeOthers(me, new Set(banned), now).map(p => {
    if (p.emote && p.emote_at && now - p.emote_at < 4000) {
      emotes.push({ id: p.email, emote: p.emote, at: p.emote_at })
    }
    return roomAt(p.x, p.z) === room ? [p.email, p.x, p.z, p.dir] as const : [p.email] as const
  })
  return { me, now, motion, emotes }
}

export type HallSnapshot = { me: string; version: number; players: HallPlayer[]; emotes: { id: string; emote: string; at: number }[]; now: number }

// 只返回大厅需要的公开字段：不含班级、邮箱以外的隐私信息；被封禁的账号不出现在大厅
export function hallSnapshot(me: string): HallSnapshot {
  const d = db()
  const now = Date.now()
  const profiles = allProfiles()
  const names = allNames()
  const banned = new Set(readShared().banned)
  const figures = new Map((d.prepare('SELECT email, data FROM figures').all() as { email: string; data: string }[]).map((r) => [r.email, r.data]))
  const presence = new Map((d.prepare('SELECT * FROM presence').all() as Row[]).map((r) => [r.email, r]))
  const players: HallPlayer[] = []
  const emotes: HallSnapshot['emotes'] = []
  // 所有已注册用户都会出现在大厅里；没有资料的只显示昵称
  for (const id of Object.keys(names)) {
    if (banned.has(id)) continue
    const p = profiles[id] ?? { school: '', interests: [], learningLangs: [], games: [] }
    const pr = presence.get(id)
    const online = id === me || (!!pr && now - pr.at < ONLINE_MS)
    const spot = pr && (online || pr.at > 0) ? { x: pr.x, z: pr.z, dir: pr.dir } : homeSpot(id)
    const raw = figures.get(id)
    const fig = raw ? FigureSchema.safeParse(JSON.parse(raw)) : null
    const tags = [p.mbti, ...(p.interests ?? []), ...(p.sports ?? []), ...(p.games ?? [])].filter((t): t is string => !!t)
    players.push({
      id,
      name: p.nickname || names[id] || id.split('@')[0],
      school: p.school || '黎安校际',
      grade: p.grade,
      major: p.major,
      gender: p.gender,
      mbti: p.mbti,
      zodiac: p.zodiac,
      tags: [...new Set(tags)].slice(0, 6),
      avatar: avatarUrl(id, p.avatar),
      figure: fig?.success ? fig.data : null,
      online,
      ...spot,
    })
    if (pr?.emote && pr.emote_at && now - pr.emote_at < 4000) emotes.push({ id, emote: pr.emote, at: pr.emote_at })
  }
  return { me, players, emotes, now, version: version() }
}
