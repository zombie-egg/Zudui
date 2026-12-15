'use client'

import { useMemo } from 'react'

import { Disclaimer } from '@/components/team/disclaimer'
import { Gate } from '@/components/team/gate'
import { Shell } from '@/components/team/shell'
import { useTeam } from '@/lib/store'
import { inviteStatus } from '@/lib/team'
import { ChartAreaInteractive } from '@/registry/new-york-v4/blocks/dashboard-01/components/chart-area-interactive'
import { DataTable } from '@/registry/new-york-v4/blocks/dashboard-01/components/data-table'
import { SectionCards } from '@/registry/new-york-v4/blocks/dashboard-01/components/section-cards'

function Dashboard() {
  const { profile, invites } = useTeam()
  const rows = useMemo(
    () =>
      invites.map((i) => ({
        id: Number(i.id.slice(1)),
        header: i.what,
        type: i.category,
        status: inviteStatus(i),
        target: String(i.joined ?? 1),
        limit: String(i.limit ?? 2),
        reviewer: i.author,
        school: i.school,
      })),
    [invites],
  )

  return (
    <>
      <div className='px-4 lg:px-6'>
        <Disclaimer />
      </div>
      <SectionCards />
      <div className='px-4 lg:px-6'>
        <ChartAreaInteractive />
      </div>
      <DataTable data={rows} mySchool={profile?.school} />
    </>
  )
}

export function Overview() {
  return (
    <Shell title='数据看板' flush tone='warm'>
      <Gate>
        <Dashboard />
      </Gate>
    </Shell>
  )
}
