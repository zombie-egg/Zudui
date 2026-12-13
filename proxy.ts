import { NextResponse, type NextRequest } from 'next/server'

import { hasBasicProfile, hasCompleteTags, PROFILE_REQUIREMENTS, publishingRequirement } from '@/lib/onboarding'
import { getProfile } from '@/lib/server/db'
import { SESSION_COOKIE, sessionUser } from '@/lib/server/session'

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname
  const authPage = path === '/login' || path === '/register'
  const user = sessionUser(request.cookies.get(SESSION_COOKIE)?.value)
  const profile = user ? getProfile(user.email) : null
  const basic = PROFILE_REQUIREMENTS.basic.path
  const tags = PROFILE_REQUIREMENTS.tags.path
  let destination: string | undefined

  if (!user) {
    if (!authPage) destination = '/login'
  } else if (!hasBasicProfile(profile)) {
    if (path !== basic) destination = basic
  } else if (path === '/publish' && publishingRequirement(profile)) {
    destination = tags
  } else if (path !== tags && !profile.tagOnboardingDone && !hasCompleteTags(profile)) {
    destination = tags
  } else if (authPage || path === basic) {
    destination = '/'
  }

  if (!destination) return NextResponse.next()
  const response = NextResponse.redirect(new URL(destination, request.url))
  response.headers.set('Cache-Control', 'private, no-store')
  return response
}

export const config = {
  matcher: ['/', '/login', '/register', '/onboarding/:path*', '/profile', '/lobby', '/match', '/dashboard', '/publish', '/hall', '/figure'],
}
