import { createHash, timingSafeEqual } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'

const privateHeaders = { 'Cache-Control': 'private, no-store', 'Vary': 'Authorization' }
const digest = (value: string) => createHash('sha256').update(value).digest()

export function proxy(request: NextRequest) {
  const password = process.env.ADMIN_PASSWORD
  if (!password?.trim()) {
    return new NextResponse('Admin access is not configured.', { status: 503, headers: privateHeaders })
  }
  const token = /^Basic ([A-Za-z0-9+/]+=*)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
  const expected = Buffer.from(`Admin:${password}`, 'utf8').toString('base64')
  if (!token || !timingSafeEqual(digest(token), digest(expected))) {
    return NextResponse.json({ error: 'Admin sign-in required' }, {
      status: 401,
      headers: { ...privateHeaders, 'WWW-Authenticate': 'Basic realm="Cricket Control", charset="UTF-8"' },
    })
  }

  // Browsers can attach cached Basic credentials to cross-site requests.
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    const site = request.headers.get('sec-fetch-site')
    const origin = request.headers.get('origin')
    if ((site && site !== 'same-origin') || (origin && origin !== `${request.nextUrl.protocol}//${request.headers.get('host')}`)) {
      return NextResponse.json({ error: 'Cross-origin write blocked' }, { status: 403, headers: privateHeaders })
    }
  }
  const response = NextResponse.next()
  response.headers.set('Cache-Control', privateHeaders['Cache-Control'])
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('Referrer-Policy', 'same-origin')
  response.headers.set('X-Frame-Options', 'SAMEORIGIN')
  return response
}
