import type { ReactNode } from 'react'
import { cn } from 'cn'

// 宣传区：宣传语 + 虚化的试验区标志水印；children 放在水印下方（如未登录时的登录/注册入口）
export function BrandPanel({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <div
      className={cn(
        'relative flex min-h-64 flex-col items-center justify-center gap-3 overflow-hidden bg-gradient-to-br from-orange-50 via-amber-50 to-white px-8 py-12 text-center dark:from-orange-950/40 dark:via-neutral-900 dark:to-neutral-900',
        className,
      )}
    >
      <div className='relative flex flex-col gap-3'>
        <h1 className='text-2xl leading-snug font-bold tracking-wide text-orange-600 md:text-3xl dark:text-orange-400'>
          汇黎安跨校所长
          <br />
          筑科创同心之队
        </h1>
        <p className='text-sm text-muted-foreground'>
          Pooling cross-campus strengths in Li&apos;an,
          <br />
          building teams united for innovation.
        </p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- 纯装饰水印，不需要图片优化 */}
      <img
        src='/lingshui-zone.png'
        alt=''
        aria-hidden
        draggable={false}
        className='pointer-events-none relative mt-2 w-56 opacity-30 mix-blend-multiply blur-[3px] select-none dark:opacity-15 dark:mix-blend-normal'
      />
      {children && <div className='relative z-10 -mt-4 flex flex-col items-center gap-3'>{children}</div>}
    </div>
  )
}

// 登录/注册共用：左侧宣传区，右侧放表单
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className='flex min-h-svh w-full items-center justify-center bg-muted/40 p-6 md:p-10'>
      <div className='grid w-full max-w-4xl overflow-hidden rounded-2xl border bg-card shadow-sm md:grid-cols-2'>
        <BrandPanel />
        <div className='flex items-center p-2 md:p-6 [&_[data-slot=card]]:border-0 [&_[data-slot=card]]:shadow-none'>{children}</div>
      </div>
    </div>
  )
}
