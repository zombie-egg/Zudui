'use client'

import { useRouter } from 'next/navigation'

import { Gate } from '@/components/team/gate'
import { InviteForm } from '@/components/team/invite-form'
import { Shell } from '@/components/team/shell'

function Publish() {
  const router = useRouter()
  return (
    <div className='mx-auto w-full max-w-2xl'>
      <InviteForm onPublished={() => router.push('/lobby')} />
    </div>
  )
}

export default function Page() {
  return (
    <Shell title='发布邀请'>
      <Gate>
        <Publish />
      </Gate>
    </Shell>
  )
}
