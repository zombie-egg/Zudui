// 本地演示账号：数据只存在浏览器里，没有后端，接小程序用户体系时替换
const ACC = 'zudui:accounts'
const SES = 'zudui:session'

type Account = { name: string; email: string; hash: string }
type Result = { ok: boolean; error?: string }

async function sha(s: string) {
  if (!globalThis.crypto?.subtle) return 'plain:' + s
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return Array.from(new Uint8Array(b))
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('')
}

function read(): Account[] {
  try {
    return JSON.parse(localStorage.getItem(ACC) ?? '[]')
  } catch {
    return []
  }
}

export async function register(name: string, email: string, password: string): Promise<Result> {
  const e = email.trim().toLowerCase()
  const list = read()
  if (list.some((a) => a.email === e)) return { ok: false, error: 'This email is already registered' }
  list.push({ name: name.trim(), email: e, hash: await sha(password) })
  try {
    localStorage.setItem(ACC, JSON.stringify(list))
    localStorage.setItem(SES, e)
  } catch {
    return { ok: false, error: 'Storage is unavailable in this browser' }
  }
  return { ok: true }
}

export async function login(email: string, password: string): Promise<Result> {
  const e = email.trim().toLowerCase()
  const a = read().find((x) => x.email === e)
  if (!a || a.hash !== (await sha(password))) return { ok: false, error: 'Invalid email or password' }
  try {
    localStorage.setItem(SES, e)
  } catch {}
  return { ok: true }
}

export function logout() {
  try {
    localStorage.removeItem(SES)
  } catch {}
}
