import { NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import crypto from 'crypto'
import { getSupabaseAdminClient, isSupabaseConfigured } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const RECEIPTS_DIR = path.join(process.cwd(), 'data', 'receipts')
const MAX_BYTES = 5 * 1024 * 1024 // 5 MB

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData()
    const entry = formData.get('file')

    if (!(entry instanceof File)) {
      return NextResponse.json({ error: 'Please select a receipt image file.' }, { status: 400 })
    }

    const ext = MIME_TO_EXT[entry.type.toLowerCase()]
    if (!ext) {
      return NextResponse.json(
        { error: 'Only PNG, JPG, WEBP, or GIF receipt images are supported.' },
        { status: 400 },
      )
    }

    if (entry.size <= 0 || entry.size > MAX_BYTES) {
      return NextResponse.json(
        { error: 'Receipt image must be smaller than 5 MB.' },
        { status: 400 },
      )
    }

    const buffer = Buffer.from(await entry.arrayBuffer())
    const filename = `receipt-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`

    if (isSupabaseConfigured()) {
      try {
        const supabase = getSupabaseAdminClient()
        const { error: uploadError } = await supabase.storage
          .from('receipts')
          .upload(filename, buffer, {
            contentType: entry.type,
            upsert: false,
          })

        if (!uploadError) {
          const { data } = supabase.storage.from('receipts').getPublicUrl(filename)
          if (data?.publicUrl) {
            return NextResponse.json({ url: data.publicUrl, filename }, { status: 201 })
          }
        }
      } catch {
        // Fall through to local receipt storage if bucket isn't created yet
      }
    }

    await fs.mkdir(RECEIPTS_DIR, { recursive: true })
    await fs.writeFile(path.join(RECEIPTS_DIR, filename), buffer)

    return NextResponse.json(
      { url: `/api/receipts/${filename}`, filename },
      { status: 201 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to upload receipt.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
