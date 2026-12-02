"use client"

import * as React from "react"
import {
  IconChartBar,
  IconDashboard,
  IconDatabase,
  IconFileDescription,
  IconFolder,
  IconHelp,
  IconInnerShadowTop,
  IconListDetails,
  IconReport,
  IconSearch,
  IconSettings,
  IconUsers,
} from "@tabler/icons-react"

import { NavDocuments } from "@/registry/new-york-v4/blocks/dashboard-01/components/nav-documents"
import { NavMain } from "@/registry/new-york-v4/blocks/dashboard-01/components/nav-main"
import { NavSecondary } from "@/registry/new-york-v4/blocks/dashboard-01/components/nav-secondary"
import { NavUser } from "@/registry/new-york-v4/blocks/dashboard-01/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/registry/new-york-v4/ui/sidebar"

const data = {
  user: {
    name: "我",
    email: "未填写院校",
    avatar: "/avatars/me.jpg",
  },
  navMain: [
    { title: "数据看板", url: "/", icon: IconDashboard },
    { title: "邀请卡片", url: "/lobby", icon: IconListDetails },
    { title: "一键匹配", url: "/match", icon: IconChartBar },
    { title: "我的邀请", url: "/lobby", icon: IconFolder },
    { title: "我的标签", url: "/profile", icon: IconUsers },
  ],
  navSecondary: [
    { title: "设置", url: "/profile", icon: IconSettings },
    { title: "帮助", url: "#", icon: IconHelp },
    { title: "搜索", url: "#", icon: IconSearch },
  ],
  documents: [
    { name: "语言搭子", url: "/lobby", icon: IconDatabase },
    { name: "考研搭子", url: "/lobby", icon: IconReport },
    { name: "运动搭子", url: "/lobby", icon: IconFileDescription },
  ],
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:p-1.5!"
            >
              <a href="/">
                <IconInnerShadowTop className="size-5!" />
                <span className="text-base font-semibold">组队大厅</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
        <NavDocuments items={data.documents} />
        <NavSecondary items={data.navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={data.user} />
      </SidebarFooter>
    </Sidebar>
  )
}
