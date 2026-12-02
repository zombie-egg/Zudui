'use client'

import { Disclaimer } from '@/components/team/disclaimer'
import { Gate } from '@/components/team/gate'
import { Shell } from '@/components/team/shell'
import { ChartAreaInteractive } from '@/registry/new-york-v4/blocks/dashboard-01/components/chart-area-interactive'
import { DataTable } from '@/registry/new-york-v4/blocks/dashboard-01/components/data-table'
import { SectionCards } from '@/registry/new-york-v4/blocks/dashboard-01/components/section-cards'

import data from './dashboard/data.json'

export default function Page() {
  return (
    <Shell title='组队大厅' flush>
      <Gate>
        <div className='px-4 lg:px-6'>
          <Disclaimer />
        </div>
        <SectionCards />
        <div className='px-4 lg:px-6'>
          <ChartAreaInteractive />
        </div>
        <DataTable data={data} />
      </Gate>
    </Shell>
  )
}
