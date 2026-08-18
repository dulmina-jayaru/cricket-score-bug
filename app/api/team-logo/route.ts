import { put } from '@vercel/blob'
import { type NextRequest, NextResponse } from 'next/server'

const MAX_BYTES = 2 * 1024 * 1024
const ALLOWED = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])

// Uploads a team crest/logo image and returns its public URL for use in the
// broadcast graphics (score bug, 3D intro, winner reveal, etc).
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const teamId = formData.get('teamId')

    if (!file) return NextResponse.json({ error: 'No file provided.' }, { status: 400 })
    if (!ALLOWED.has(file.type)) {
      return NextResponse.json({ error: 'Logo must be a PNG, JPG, WEBP, or SVG image.' }, { status: 400 })
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'Logo must be smaller than 2MB.' }, { status: 400 })
    }

    const ext = file.name.split('.').pop() || 'png'
    const key = `team-logos/${typeof teamId === 'string' && teamId ? teamId : crypto.randomUUID()}-${Date.now()}.${ext}`
    const blob = await put(key, file, { access: 'public' })

    return NextResponse.json({ url: blob.url })
  } catch (error) {
    console.error('[v0] team logo upload error:', error)
    return NextResponse.json({ error: 'Logo upload failed.' }, { status: 500 })
  }
}
