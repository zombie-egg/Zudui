'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import {
  IconDotsVertical,
  IconFolder,
  IconLogout,
  IconMail,
  IconNotification,
  IconUserCircle,
  IconUsers,
} from '@tabler/icons-react'

import { ProfileSheet } from '@/components/team/profile-sheet'
import { logout } from '@/lib/auth'
import { useTeam } from '@/lib/store'
import { DEFAULT_AVATAR } from '@/lib/team'
import { Avatar, AvatarFallback, AvatarImage } from '@/registry/new-york-v4/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/registry/new-york-v4/ui/dropdown-menu'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/registry/new-york-v4/ui/sidebar'

function Count({ n }: { n: number }) {
  if (n <= 0) return null
  return <span className='ml-auto rounded-full bg-red-500 px-1.5 text-xs text-white'>{n}</span>
}

export function NavUser() {
  const router = useRouter()
  const { isMobile } = useSidebar()
  const { profile, userName, openPanel, unread, unreadMessages } = useTeam()
  const [open, setOpen] = React.useState(false)

  const name = userName
  const sub = profile?.school || '未填写院校'
  const avatar = profile?.avatar || DEFAULT_AVATAR

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                size='lg'
                className='data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground'
              >
                <Avatar className='h-8 w-8 rounded-lg'>
                  <AvatarImage src={avatar} alt={name} draggable={false} />
                  <AvatarFallback className='rounded-lg'>{name.slice(0, 1)}</AvatarFallback>
                </Avatar>
                <div className='grid flex-1 text-left text-sm leading-tight'>
                  <span className='truncate font-medium'>{name}</span>
                  <span className='truncate text-xs text-muted-foreground'>{sub}</span>
                </div>
                <IconDotsVertical className='ml-auto size-4' />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className='w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg'
              side={isMobile ? 'bottom' : 'right'}
              align='end'
              sideOffset={4}
            >
              <DropdownMenuLabel className='p-0 font-normal'>
                <div className='flex items-center gap-2 px-1 py-1.5 text-left text-sm'>
                  <Avatar className='h-8 w-8 rounded-lg'>
                    <AvatarImage src={avatar} alt={name} draggable={false} />
                    <AvatarFallback className='rounded-lg'>{name.slice(0, 1)}</AvatarFallback>
                  </Avatar>
                  <div className='grid flex-1 text-left text-sm leading-tight'>
                    <span className='truncate font-medium'>{name}</span>
                    <span className='truncate text-xs text-muted-foreground'>{sub}</span>
                  </div>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem onSelect={() => setOpen(true)}>
                  <IconUserCircle />
                  个人资料
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => openPanel('mine')}>
                  <IconFolder />
                  我的组队
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => openPanel('messages')}>
                  <IconMail />
                  我的私信
                  <Count n={unreadMessages} />
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => openPanel('notices')}>
                  <IconNotification />
                  消息通知
                  <Count n={unread} />
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => openPanel('accounts')}>
                  <IconUsers />
                  切换账号
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={async () => {
                  await logout()
                  router.replace('/login')
                  router.refresh()
                }}
              >
                <IconLogout />
                退出登录
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
      <ProfileSheet open={open} onOpenChange={setOpen} />
    </>
  )
}
