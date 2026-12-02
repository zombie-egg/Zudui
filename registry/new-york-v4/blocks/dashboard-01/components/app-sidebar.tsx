"use client"

import * as React from "react"
import Image from "next/image"
import {
  IconChartBar,
  IconDashboard,
  IconDatabase,
  IconCategory,
  IconDeviceGamepad2,
  IconFolder,
  IconHelp,
  IconListDetails,
  IconReport,
  IconRun,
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
  navMain: [
    { title: "数据看板", url: "/", icon: IconDashboard },
    { title: "邀请卡片", url: "/lobby", icon: IconListDetails },
    { title: "一键匹配", url: "/match", icon: IconChartBar },
    { title: "我的邀请", url: "/lobby", icon: IconFolder },
    { title: "我的标签", url: "/profile", icon: IconUsers },
  ],
  // 设置、帮助、搜索只是 demo，没有对应界面
  navSecondary: [
    { title: "设置", url: "#", icon: IconSettings },
    { title: "帮助", url: "#", icon: IconHelp },
    { title: "搜索", url: "#", icon: IconSearch },
  ],
  // 点击分类进入邀请卡片页并按该分类筛选
  documents: [
    { name: "语言搭子", url: "/lobby?c=语言搭子", icon: IconDatabase },
    { name: "考研搭子", url: "/lobby?c=考研搭子", icon: IconReport },
    { name: "运动搭子", url: "/lobby?c=运动搭子", icon: IconRun },
    { name: "娱乐搭子", url: "/lobby?c=娱乐搭子", icon: IconDeviceGamepad2 },
    { name: "学习搭子", url: "/lobby?c=学习搭子", icon: IconListDetails },
    { name: "旅行搭子", url: "/lobby?c=旅行搭子", icon: IconChartBar },
    { name: "其他搭子", url: "/lobby?c=其他搭子", icon: IconCategory },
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
                <Image
                  src="/lixian-logo.jpg"
                  alt="黎安校际"
                  width={24}
                  height={24}
                  className="size-6! rounded-md object-cover"
                />
                <span className="text-base font-semibold">黎安校际组队大厅</span>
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
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  )
}
