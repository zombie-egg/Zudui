'use client'

import { useRouter } from 'next/navigation'

import { Gate } from '@/components/team/gate'
import { ProfileForm } from '@/components/team/profile-form'
import { Shell } from '@/components/team/shell'
import { useTeam } from '@/lib/store'
import { Button } from '@/registry/new-york-v4/ui/button'

export default function Page() {
  const router = useRouter()
  const { openPanel } = useTeam()
  return (
    <Shell title='我的标签'>
      <Gate requireSchool={false}>
        <div className='mx-auto flex w-full max-w-2xl justify-end'>
          <Button variant='outline' onClick={() => openPanel('mine')}>我的组队</Button>
        </div>
        <ProfileForm onSaved={() => router.push('/')} />
      </Gate>
    </Shell>
  )
}
