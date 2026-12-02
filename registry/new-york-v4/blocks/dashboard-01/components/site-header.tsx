"use client"

import { useTeam } from "@/lib/store"
import { Button } from "@/registry/new-york-v4/ui/button"
import { Separator } from "@/registry/new-york-v4/ui/separator"
import { SidebarTrigger } from "@/registry/new-york-v4/ui/sidebar"

export function SiteHeader({ title = "组队大厅" }: { title?: string }) {
  const { ready, signedIn: hasSession } = useTeam()
  // 已登录时不显示登录入口；数据加载完之前也先不显示，避免闪一下
  const signedIn = !ready || hasSession
  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
      <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mx-2 data-[orientation=vertical]:h-4"
        />
        <h1 className="text-base font-medium">{title}</h1>
        <div className="ml-auto flex items-center gap-2">
          {!signedIn && (
            <Button variant="ghost" asChild size="sm" className="hidden sm:flex">
              <a href="/login" className="dark:text-foreground">
                登录
              </a>
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
