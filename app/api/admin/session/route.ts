import { NextResponse } from 'next/server'
import {
  ADMIN_SESSION_COOKIE,
  isAdminAuthorized,
  isAdminCredentialsConfigured,
  signAdminToken,
  verifyAdminCredentials,
} from '@/lib/admin-auth'

export const dynamic = 'force-dynamic'

export async function GET() {
  const configured = isAdminCredentialsConfigured()
  const authorized = await isAdminAuthorized()
  return NextResponse.json({
    authorized,
    configured,
  })
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    username?: string
    password?: string
    passcode?: string
  }

  const username = (body.username ?? 'admin').trim()
  const password = (body.password ?? body.passcode ?? '').trim()

  const result = await verifyAdminCredentials(username, password)
  if (!result.ok || !result.subject) {
    return NextResponse.json(
      { error: result.reason ?? 'Invalid admin credentials.' },
      { status: 401 },
    )
  }

  const isHttps =
    request.headers.get('x-forwarded-proto') === 'https' ||
    new URL(request.url).protocol === 'https:'

  const response = NextResponse.json({ authorized: true, configured: true })
  response.cookies.set(ADMIN_SESSION_COOKIE, signAdminToken(result.subject), {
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
