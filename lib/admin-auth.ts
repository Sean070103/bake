import crypto from 'crypto'
import { cookies } from 'next/headers'

export const ADMIN_SESSION_COOKIE = 'sb_admin_session'

function getConfiguredPasscode(): string {
  return (process.env.ADMIN_PASSCODE ?? '').trim()
}

export function isAdminPasscodeEnabled(): boolean {
  return getConfiguredPasscode().length > 0
}

function getSigningSecret(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    getConfiguredPasscode() ||
    'soft-bakes-local-fallback'
  )
}

export function signAdminToken(): string {
  const passcode = getConfiguredPasscode()
  return crypto.createHmac('sha256', getSigningSecret()).update(`admin:${passcode}`).digest('hex')
}

export function verifyPasscodeInput(candidate: string): boolean {
  const expected = getConfiguredPasscode()
  if (!expected) return true
  const a = Buffer.from(candidate.trim(), 'utf8')
  const b = Buffer.from(expected, 'utf8')
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

export async function isAdminAuthorized(): Promise<boolean> {
  if (!isAdminPasscodeEnabled()) {
    return true
  }
  const cookieStore = await cookies()
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value
  if (!token) return false
  const expected = signAdminToken()
  const a = Buffer.from(token, 'utf8')
  const b = Buffer.from(expected, 'utf8')
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}
