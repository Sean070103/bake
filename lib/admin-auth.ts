import crypto from 'crypto'
import { cookies } from 'next/headers'
import { createClient } from '@supabase/supabase-js'

export const ADMIN_SESSION_COOKIE = 'sb_admin_session'

function getConfiguredUsername(): string {
  return (process.env.ADMIN_USERNAME ?? 'admin').trim()
}

function getConfiguredPassword(): string {
  return (process.env.ADMIN_PASSWORD ?? process.env.ADMIN_PASSCODE ?? '').trim()
}

function getConfiguredSupabaseAdminEmail(): string {
  return (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase()
}

export function isAdminCredentialsConfigured(): boolean {
  return getConfiguredPassword().length > 0 || getConfiguredSupabaseAdminEmail().length > 0
}

function getSigningSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    getConfiguredPassword() ||
    crypto.createHash('sha256').update(process.cwd()).digest('hex')
  )
}

function getCredentialFingerprint(): string {
  const basis = `${getConfiguredUsername()}:${getConfiguredPassword()}:${getConfiguredSupabaseAdminEmail()}`
  return crypto.createHash('sha256').update(basis).digest('hex').slice(0, 16)
}

export function signAdminToken(subject: string): string {
  const payload = `${subject}:${getCredentialFingerprint()}`
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('hex')
  return `${Buffer.from(payload, 'utf8').toString('base64url')}.${sig}`
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export async function verifyAdminCredentials(
  usernameInput: string,
  passwordInput: string,
): Promise<{ ok: boolean; subject?: string; reason?: string }> {
  const username = usernameInput.trim()
  const password = passwordInput.trim()
  if (!username || !password) {
    return { ok: false, reason: 'Username and password are required.' }
  }

  const configuredPassword = getConfiguredPassword()
  if (configuredPassword) {
    const expectedUsername = getConfiguredUsername()
    const userOk = safeEqualString(username.toLowerCase(), expectedUsername.toLowerCase())
    const passOk = safeEqualString(password, configuredPassword)
    if (userOk && passOk) {
      return { ok: true, subject: expectedUsername }
    }
  }

  const allowedEmail = getConfiguredSupabaseAdminEmail()
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const supabaseAnonKey = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    ''
  ).trim()

  if (allowedEmail && supabaseUrl && supabaseAnonKey && username.includes('@')) {
    if (username.toLowerCase() === allowedEmail) {
      const client = createClient(supabaseUrl, supabaseAnonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
      const { data, error } = await client.auth.signInWithPassword({
        email: username,
        password,
      })
      if (!error && data.user?.email?.toLowerCase() === allowedEmail) {
        return { ok: true, subject: data.user.email }
      }
    }
  }

  if (!isAdminCredentialsConfigured()) {
    return {
      ok: false,
      reason:
        'Admin credentials are not configured yet. Set ADMIN_USERNAME & ADMIN_PASSWORD in .env.local or Vercel Environment Variables.',
    }
  }

  return { ok: false, reason: 'Invalid admin username or password.' }
}

export async function isAdminAuthorized(): Promise<boolean> {
  if (!isAdminCredentialsConfigured()) {
    return false
  }
  const cookieStore = await cookies()
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value
  if (!token) return false

  const parts = token.split('.')
  if (parts.length !== 2) return false
  const [encodedPayload, sig] = parts

  let payload = ''
  try {
    payload = Buffer.from(encodedPayload, 'base64url').toString('utf8')
  } catch {
    return false
  }

  const expectedSig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('hex')
  if (!safeEqualString(sig, expectedSig)) return false

  const expectedFingerprint = getCredentialFingerprint()
  return payload.endsWith(`:${expectedFingerprint}`)
}
