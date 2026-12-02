'use client'

import { useRouter } from 'next/navigation'

import { Gate } from '@/components/team/gate'
import { ProfileForm } from '@/components/team/profile-form'
import { Shell } from '@/components/team/shell'
import { useTeam } from '@/lib/store'

export default function Page() {
  const router = useRouter()
  const { ready, signedIn } = useTeam()
  return (
    <Shell title='我的标签'>
      {ready && (signedIn ? <ProfileForm onSaved={() => router.push('/')} /> : <Gate>{null}</Gate>)}
    </Shell>
  )
}
