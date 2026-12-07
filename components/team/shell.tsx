'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  IconBell, IconChartBar, IconChevronDown, IconCompass, IconFolder, IconHelp, IconLogout,
  IconMessageCircle, IconPlus, IconSearch, IconSettings, IconSparkles, IconUserCircle, IconUsers,
} from '@tabler/icons-react'

import { HelpSheet } from '@/components/team/help-sheet'
import { InviteForm } from '@/components/team/invite-form'
import { ProfileSheet } from '@/components/team/profile-sheet'
import { SearchSheet } from '@/components/team/search-sheet'
import { SettingsSheet } from '@/components/team/settings-sheet'
import { logout } from '@/lib/auth'
import { PROFILE_REQUIREMENTS, publishingRequirement } from '@/lib/onboarding'
import { useSettings } from '@/lib/settings'
import { useTeam } from '@/lib/store'
import { Avatar, AvatarFallback, AvatarImage } from '@/registry/new-york-v4/ui/avatar'
import { Button } from '@/registry/new-york-v4/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/registry/new-york-v4/ui/dropdown-menu'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/registry/new-york-v4/ui/sheet'

export function Brand({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className='campus-brand'>
      <span className='campus-brand-icon'><IconUsers aria-hidden='true' /></span>
      <span>黎安组队<span className='campus-brand-sub'>校际组队大厅</span></span>
    </Link>
  )
}

function PublishButton({ mobile = false }: { mobile?: boolean }) {
  const { profile } = useTeam()
  const [open, setOpen] = useState(false)
  const label = <><IconPlus aria-hidden='true' /><span>发起组队</span></>
  const className = mobile ? 'campus-fab' : 'campus-publish'
  const requiredProfile = publishingRequirement(profile)
  if (requiredProfile) {
    return <Button asChild className={className}><Link href={PROFILE_REQUIREMENTS[requiredProfile].path}>{label}</Link></Button>
  }
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild><Button className={className}>{label}</Button></SheetTrigger>
      <SheetContent side='bottom' className='campus-publish-sheet'>
        <SheetHeader>
          <SheetTitle>发起组队</SheetTitle>
          <SheetDescription>写下想约的事，发布到组队大厅。</SheetDescription>
        </SheetHeader>
        <InviteForm compact onPublished={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  )
}

function Unread({ count }: { count: number }) {
  return count > 0 ? <span className='campus-unread' aria-label={`未读 ${count} 条`}>{count > 99 ? '99+' : count}</span> : null
}

export function Shell({ title, children, flush }: { title: string; children: ReactNode; flush?: boolean }) {
  const pathname = usePathname()
  const router = useRouter()
  const { ready, signedIn, userName, profile, openPanel, unread, unreadMessages } = useTeam()
  const [utility, setUtility] = useState<'profile' | 'settings' | 'search' | 'help' | null>(null)
  useSettings()
  const lobby = pathname === '/' || pathname === '/lobby'
  const match = pathname === '/match'
  const account = pathname === '/profile'
  const profilePath = signedIn ? '/profile' : '/login'
  const messages = () => openPanel('messages')

  return (
    <>
      <a className='campus-skip' href='#main-content'>跳到主要内容</a>
      <header className='campus-header'>
        <div className='campus-header-inner'>
          <Brand />
          <nav className='campus-desktop-nav' aria-label='主导航'>
            <Link href='/' aria-current={lobby ? 'page' : undefined}><IconCompass aria-hidden='true' />组队大厅</Link>
            <Link href='/match' aria-current={match ? 'page' : undefined}><IconSparkles aria-hidden='true' />一键匹配</Link>
            <Link href='/dashboard' aria-current={pathname === '/dashboard' ? 'page' : undefined}><IconChartBar aria-hidden='true' />数据看板</Link>
          </nav>
          <div className='campus-header-actions'>
            {ready && signedIn && <>
              <button type='button' className='campus-icon-button campus-header-messages' aria-label='我的私信' onClick={messages}>
                <IconMessageCircle aria-hidden='true' /><Unread count={unreadMessages} />
              </button>
              <button type='button' className='campus-icon-button' aria-label='消息通知' onClick={() => openPanel('notices')}>
                <IconBell aria-hidden='true' /><Unread count={unread} />
              </button>
            </>}
            {ready && <>
              {signedIn && pathname !== '/publish' && <div className='campus-desktop-publish'><PublishButton /></div>}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type='button' className='campus-account' aria-label={signedIn ? '账号菜单' : '访客菜单'}>
                    <Avatar className='size-8'>
                      {profile?.avatar && <AvatarImage src={profile.avatar} alt='' />}
                      <AvatarFallback>{signedIn ? userName.slice(0, 1) : <IconUserCircle aria-hidden='true' className='size-5' />}</AvatarFallback>
                    </Avatar>
                    {signedIn && <span>{userName}</span>}
                    <IconChevronDown aria-hidden='true' className='campus-account-chevron' />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align='end' sideOffset={8} className='min-w-48'>
                  {signedIn ? <>
                    <DropdownMenuLabel className='max-w-52 truncate'>{userName} · {profile?.school || '未填写院校'}</DropdownMenuLabel>
                    <DropdownMenuItem onSelect={() => setUtility('profile')}><IconUserCircle />个人资料</DropdownMenuItem>
                    <DropdownMenuItem asChild><Link href='/profile'><IconUserCircle />我的标签</Link></DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => openPanel('mine')}><IconFolder />我的组队</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => openPanel('accounts')}><IconUsers />切换账号</DropdownMenuItem>
                  </> : <DropdownMenuItem asChild><Link href='/login'><IconUserCircle />登录</Link></DropdownMenuItem>}
                  <DropdownMenuItem asChild><Link href='/dashboard'><IconChartBar />数据看板</Link></DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => setUtility('search')}><IconSearch />搜索邀请</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setUtility('settings')}><IconSettings />设置</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setUtility('help')}><IconHelp />帮助</DropdownMenuItem>
                  {signedIn && <DropdownMenuItem onSelect={async () => { await logout(); router.replace('/login'); router.refresh() }}><IconLogout />退出登录</DropdownMenuItem>}
                </DropdownMenuContent>
              </DropdownMenu>
            </>}
          </div>
        </div>
      </header>
      <main id='main-content' tabIndex={-1} className='campus-main' data-lobby={lobby || undefined}>
        {!lobby && <h1 className={flush ? 'sr-only' : 'campus-page-title'}>{title}</h1>}
        {children}
      </main>
      <nav className='campus-bottom-nav' aria-label='底部导航'>
        <Link href='/' aria-current={lobby ? 'page' : undefined}><IconCompass aria-hidden='true' />大厅</Link>
        <Link href='/match' aria-current={match ? 'page' : undefined}><IconSparkles aria-hidden='true' />匹配</Link>
        {signedIn
          ? <button type='button' onClick={messages}><IconMessageCircle aria-hidden='true' /><Unread count={unreadMessages} />私信</button>
          : <Link href='/login'><IconMessageCircle aria-hidden='true' />私信</Link>}
        <Link href={profilePath} aria-current={account ? 'page' : undefined}><IconUserCircle aria-hidden='true' />我的</Link>
      </nav>
      {signedIn && pathname !== '/publish' && <div className='campus-mobile-publish'><PublishButton mobile /></div>}
      <ProfileSheet open={utility === 'profile'} onOpenChange={(open) => !open && setUtility(null)} />
      <SettingsSheet open={utility === 'settings'} onOpenChange={(open) => !open && setUtility(null)} />
      <SearchSheet open={utility === 'search'} onOpenChange={(open) => !open && setUtility(null)} />
      <HelpSheet open={utility === 'help'} onOpenChange={(open) => !open && setUtility(null)} />
    </>
  )
}
