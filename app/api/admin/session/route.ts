import { NextResponse } from 'next/server'
import {
  ADMIN_SESSION_COOKIE,
  isAdminAuthorized,
  isAdminPasscodeEnabled,
  signAdminToken,
  verifyPasscodeInput,
} from '@/lib/admin-auth'

export const dynamic = 'force-dynamic'

export async function GET() {
  const authorized = await isAdminAuthorized()
  return NextResponse.json({
    authorized,
    passcodeEnabled: isAdminPasscodeEnabled(),
  })
}

export async function POST(request: Request) {
  if (!isAdminPasscodeEnabled()) {
    return NextResponse.json({ authorized: true, passcodeEnabled: false })
  }

  const body = (await request.json().catch(() => ({}))) as { passcode?: string }
  if (!body.passcode || !verifyPasscodeInput(body.passcode)) {
    return NextResponse.json({ error: 'Incorrect admin passcode.' }, { status: 401 })
  }

  const isHttps =
    request.headers.get('x-forwarded-proto') === 'https' ||
    new URL(request.url).protocol === 'https:'

  const response = NextResponse.json({ authorized: true, passcodeEnabled: true })
  response.cookies.set(ADMIN_SESSION_COOKIE, signAdminToken(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  })
  return response
}

export async function DELETE() {
  const response = NextResponse.json({ authorized: false })
  response.cookies.set(ADMIN_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })
  return response
}
