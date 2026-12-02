'use client'

import type { ReactNode } from 'react'

import { AppSidebar } from '@/registry/new-york-v4/blocks/dashboard-01/components/app-sidebar'
import { SiteHeader } from '@/registry/new-york-v4/blocks/dashboard-01/components/site-header'
import { SidebarInset, SidebarProvider } from '@/registry/new-york-v4/ui/sidebar'

// 与原 dashboard-01 完全相同的外壳：左侧栏 + 顶栏 + 内容区
export function Shell({ title, children, flush }: { title: string; children: ReactNode; flush?: boolean }) {
  return (
    <SidebarProvider
      style={
        {
          '--sidebar-width': 'calc(var(--spacing) * 72)',
          '--header-height': 'calc(var(--spacing) * 12)',
        } as React.CSSProperties
      }
    >
      <AppSidebar variant='inset' />
      <SidebarInset>
        <SiteHeader title={title} />
        <div className='flex flex-1 flex-col'>
          <div className='@container/main flex flex-1 flex-col gap-2'>
            <div className={flush ? 'flex flex-col gap-4 py-4 md:gap-6 md:py-6' : 'flex flex-col gap-4 px-4 py-4 md:gap-6 md:py-6 lg:px-6'}>{children}</div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
