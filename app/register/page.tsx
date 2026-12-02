import { AuthLayout } from '@/components/team/auth-layout'
import { SignupForm } from '@/registry/new-york-v4/blocks/signup-01/components/signup-form'

export default function Page() {
  return (
    <AuthLayout>
      <SignupForm className='w-full' />
    </AuthLayout>
  )
}
