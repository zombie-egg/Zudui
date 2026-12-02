'use client'

import * as React from 'react'
import { type Icon } from '@tabler/icons-react'

import { HelpSheet } from '@/components/team/help-sheet'
import { SearchSheet } from '@/components/team/search-sheet'
import { SettingsSheet } from '@/components/team/settings-sheet'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/registry/new-york-v4/ui/sidebar'

export function NavSecondary({
  items,
  ...props
}: {
  items: {
    title: string
    url: string
    icon: Icon
  }[]
} & React.ComponentPropsWithoutRef<typeof SidebarGroup>) {
  const [panel, setPanel] = React.useState<string | null>(null)
  const close = (v: boolean) => {
    if (!v) setPanel(null)
  }

  return (
    <>
      <SidebarGroup {...props}>
        <SidebarGroupContent>
          <SidebarMenu>
            {items.map((item) => (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton onClick={() => setPanel(item.title)}>
                  <item.icon />
                  <span>{item.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
      <SettingsSheet open={panel === '设置'} onOpenChange={close} />
      <HelpSheet open={panel === '帮助'} onOpenChange={close} />
      <SearchSheet open={panel === '搜索'} onOpenChange={close} />
    </>
  )
}
