'use client'

import { AccountsSheet } from '@/components/team/accounts-sheet'
import { InviteSheet } from '@/components/team/invite-sheet'
import { MessagesSheet } from '@/components/team/messages-sheet'
import { MineSheet } from '@/components/team/mine-sheet'
import { NoticesSheet } from '@/components/team/notices-sheet'

export function TeamPanels() {
  return (
    <>
      <MessagesSheet />
      <NoticesSheet />
      <MineSheet />
      <AccountsSheet />
      <InviteSheet />
    </>
  )
}
