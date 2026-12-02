"use client"

import { IconCirclePlusFilled, IconMail, type Icon } from "@tabler/icons-react"

import { useTeam } from "@/lib/store"
import { Button } from "@/registry/new-york-v4/ui/button"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/registry/new-york-v4/ui/sidebar"

export function NavMain({
  items,
}: {
  items: {
    title: string
    url: string
    icon?: Icon
  }[]
}) {
  const { openPanel, unreadMessages } = useTeam()
  return (
    <SidebarGroup>
      <SidebarGroupContent className="flex flex-col gap-2">
        <SidebarMenu>
          <SidebarMenuItem className="flex items-center gap-2">
            <SidebarMenuButton
              tooltip="发布邀请"
              onClick={() => (window.location.href = "/publish")}
              className="min-w-8 bg-neutral-100 text-neutral-900 duration-200 ease-linear hover:bg-neutral-200 hover:text-neutral-900 active:bg-neutral-200 active:text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-700"
            >
              <IconCirclePlusFilled />
              <span>发布邀请</span>
            </SidebarMenuButton>
            <Button
              size="icon"
              className="relative size-8 group-data-[collapsible=icon]:opacity-0"
              variant="outline"
              onClick={() => openPanel("messages")}
            >
              <IconMail />
              {unreadMessages > 0 && (
                <span className="absolute -top-1 -right-1 size-2.5 rounded-full bg-red-500 ring-2 ring-sidebar" />
              )}
              <span className="sr-only">私信</span>
            </Button>
          </SidebarMenuItem>
        </SidebarMenu>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton asChild tooltip={item.title}>
                <a href={item.url}>
                  {item.icon && <item.icon />}
                  <span>{item.title}</span>
                </a>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
