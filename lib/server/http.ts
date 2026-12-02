import type { ZodType } from 'zod'

// 只接受同源的 JSON 请求，挡住跨站表单提交（CSRF）
export async function readJson<T>(req: Request, schema: ZodType<T>): Promise<{ data: T } | { error: Response }> {
  const origin = req.headers.get('origin')
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host')
  if (origin && host && new URL(origin).host !== host) return { error: fail('请求来源不合法', 403) }
  if (!req.headers.get('content-type')?.includes('application/json')) return { error: fail('请求格式不正确', 415) }
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return { error: fail('请求格式不正确') }
  }
  const r = schema.safeParse(body)
  if (!r.success) return { error: fail('参数不正确') }
  return { data: r.data }
}

export const fail = (error: string, status = 400) => Response.json({ ok: false, error }, { status })

export const normEmail = (e: string) => e.trim().toLowerCase()
