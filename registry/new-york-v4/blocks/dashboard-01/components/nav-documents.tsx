"use client"

import * as React from "react"
import {
  IconDots,
  IconFolder,
  IconShare3,
  IconTrash,
  type Icon,
} from "@tabler/icons-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/registry/new-york-v4/ui/dropdown-menu"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/registry/new-york-v4/ui/sidebar"

// "更多"的展开状态存在 sessionStorage 里：点分类会整页跳转，组件重新挂载后仍保持展开
const MORE_KEY = "zudui:nav-more"
const MORE_EVENT = "zudui:nav-more"

function readMore() {
  try {
    return sessionStorage.getItem(MORE_KEY) === "1"
  } catch {
    return false
  }
}

function writeMore(v: boolean) {
  try {
    sessionStorage.setItem(MORE_KEY, v ? "1" : "0")
  } catch {}
  window.dispatchEvent(new Event(MORE_EVENT))
}

function subscribeMore(cb: () => void) {
  window.addEventListener(MORE_EVENT, cb)
  return () => window.removeEventListener(MORE_EVENT, cb)
}

export function NavDocuments({
  items,
}: {
  items: {
    name: string
    url: string
    icon: Icon
  }[]
}) {
  const { isMobile } = useSidebar()
  const all = React.useSyncExternalStore(subscribeMore, readMore, () => false)
  const list = all ? items : items.slice(0, 3)

  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel>搭子分类</SidebarGroupLabel>
      <SidebarMenu>
        {list.map((item) => (
          <SidebarMenuItem key={item.name}>
            <SidebarMenuButton asChild>
              <a href={item.url}>
                <item.icon />
                <span>{item.name}</span>
              </a>
            </SidebarMenuButton>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuAction
                  showOnHover
                  className="rounded-sm data-[state=open]:bg-accent"
                >
                  <IconDots />
                  <span className="sr-only">More</span>
                </SidebarMenuAction>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-24 rounded-lg"
                side={isMobile ? "bottom" : "right"}
                align={isMobile ? "end" : "start"}
              >
                <DropdownMenuItem>
                  <IconFolder />
                  <span>查看</span>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <IconShare3 />
                  <span>分享</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive">
                  <IconTrash />
                  <span>举报</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        ))}
        {items.length > 3 && (
          <SidebarMenuItem>
            <SidebarMenuButton className="text-sidebar-foreground/70" onClick={() => writeMore(!all)}>
              <IconDots className="text-sidebar-foreground/70" />
              <span>{all ? "收起" : "更多"}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )}
      </SidebarMenu>
    </SidebarGroup>
  )
}
