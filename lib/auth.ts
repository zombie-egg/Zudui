// 浏览器端的账号接口：全部走服务端 /api/auth/*，登录态是 httpOnly cookie，前端拿不到 token
type Result = { ok: boolean; error?: string }

export async function post(url: string, body: unknown = {}): Promise<Result & Record<string, unknown>> {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = await r.json().catch(() => ({}))
    return { ok: r.ok && j.ok !== false, ...j, error: j.error ?? (r.ok ? undefined : '网络异常，请稍后再试') }
  } catch {
    return { ok: false, error: '网络异常，请检查网络后再试' }
  }
}

const changed = () => {
  try {
    window.dispatchEvent(new Event('zudui:session'))
  } catch {}
}

export const sendCode = (email: string, purpose: 'register' | 'login') => post('/api/auth/code', { email, purpose })

export async function register(name: string, email: string, password: string, code: string): Promise<Result> {
  const r = await post('/api/auth/register', { name, email, password, code })
  if (r.ok) changed()
  return r
}

export async function login(email: string, password: string): Promise<Result> {
  const r = await post('/api/auth/login', { email, password })
  if (r.ok) changed()
  return r
}

export async function loginWithCode(email: string, code: string): Promise<Result> {
  const r = await post('/api/auth/login', { email, code })
  if (r.ok) changed()
  return r
}

export async function logout() {
  await post('/api/auth/logout')
  changed()
}

// 只能切换到已经互相关联的账号，服务端会再校验一次
export async function switchTo(email: string): Promise<Result> {
  const r = await post('/api/auth/switch', { email })
  if (r.ok) changed()
  return r
}
