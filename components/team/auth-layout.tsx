import type { ReactNode } from 'react'
import Image from 'next/image'

export function BrandPanel() {
  return (
    <div className='auth-brand-panel'>
      <Image src='/lixian-logo.jpg' className='auth-brand-logo' alt='' width={48} height={48} />
      <h1>黎安校际<br />组队大厅</h1>
      <p>从课堂到球场，在校园遇见你的搭子。</p>
      <div className='auth-brand-orbit' aria-hidden='true' />
    </div>
  )
}

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className='auth-page'>
      <div className='auth-layout'>
        <BrandPanel />
        <div className='auth-panel'>{children}</div>
      </div>
    </main>
  )
}
