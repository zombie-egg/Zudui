'use client'

import { useRouter } from 'next/navigation'

import { ProfileForm } from '@/components/team/profile-form'
import { Shell } from '@/components/team/shell'
import { useTeam } from '@/lib/store'

export default function Page() {
  const router = useRouter()
  const { ready } = useTeam()
  return (
    <Shell title='我的标签'>
      {ready && <ProfileForm onSaved={() => router.push('/')} />}
    </Shell>
  )
}
