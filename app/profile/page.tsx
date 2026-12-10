'use client'

import { toast } from 'sonner'

import { FigureCard } from '@/components/hall/figure-editor'
import { Gate } from '@/components/team/gate'
import { ProfileForm } from '@/components/team/profile-form'
import { Shell } from '@/components/team/shell'
import { hasCompleteTags, PROFILE_REQUIREMENTS } from '@/lib/onboarding'
import { useTeam } from '@/lib/store'
import { Button } from '@/registry/new-york-v4/ui/button'

export default function Page() {
  const { openPanel, profile, userId } = useTeam()
  return (
    <Shell title='我的'>
      <Gate>
        <div className='onboarding-card mx-auto w-full max-w-2xl'>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <p className='text-sm text-muted-foreground'>
              {hasCompleteTags(profile) ? '个人标签已完善，可以发布组队邀请。' : PROFILE_REQUIREMENTS.tags.message}
            </p>
            <Button variant='outline' onClick={() => openPanel('mine')}>我的组队</Button>
          </div>
          <FigureCard />
          <ProfileForm key={userId} mode='edit' onSaved={() => toast.success('个人资料已保存')} />
        </div>
      </Gate>
    </Shell>
  )
}
