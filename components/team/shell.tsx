'use client'

import type { ReactNode } from 'react'

import { TeamSidebar } from '@/components/team/team-sidebar'
import { Separator } from '@/registry/new-york-v4/ui/separator'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/registry/new-york-v4/ui/sidebar'

export function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SidebarProvider
      style={
        {
          '--sidebar-width': 'calc(var(--spacing) * 72)',
          '--header-height': 'calc(var(--spacing) * 12)',
        } as React.CSSProperties
      }
    >
      <TeamSidebar variant='inset' />
      <SidebarInset>
        <header className='flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)'>
          <div className='flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6'>
            <SidebarTrigger className='-ml-1' />
            <Separator orientation='vertical' className='mx-2 data-[orientation=vertical]:h-4' />
            <h1 className='text-base font-medium'>{title}</h1>
          </div>
        </header>
        <div className='flex flex-1 flex-col'>
          <div className='@container/main flex flex-1 flex-col gap-2'>
            <div className='flex flex-col gap-4 px-4 py-4 md:gap-6 md:py-6 lg:px-6'>{children}</div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
