import { AuthLayout } from "@/components/team/auth-layout"
import { LoginForm } from "@/registry/new-york-v4/blocks/login-01/components/login-form"

export default function Page() {
  return (
    <AuthLayout>
      <LoginForm className="w-full" />
    </AuthLayout>
  )
}
