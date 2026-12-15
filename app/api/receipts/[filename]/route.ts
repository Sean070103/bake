import { NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import { isAdminAuthorized } from '@/lib/admin-auth'

export const dynamic = 'force-dynamic'

const RECEIPTS_DIR = path.join(process.cwd(), 'data', 'receipts')
const SAFE_FILENAME_RE = /^receipt-[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|gif)$/

const EXT_TO_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> },
) {
  if (!(await isAdminAuthorized())) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 })
  }
  const { filename } = await context.params
  if (!SAFE_FILENAME_RE.test(filename)) {
    return NextResponse.json({ error: 'Invalid receipt filename.' }, { status: 400 })
  }

  const ext = filename.split('.').pop()?.toLowerCase() ?? 'jpg'
  const contentType = EXT_TO_MIME[ext] ?? 'application/octet-stream'

  try {
    const data = await fs.readFile(path.join(RECEIPTS_DIR, filename))
    return new NextResponse(data, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  } catch {
    return NextResponse.json({ error: 'Receipt not found.' }, { status: 404 })
  }
}
