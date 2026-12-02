import { allowOpen, recordOpen } from '@/lib/guest-store'
import { readOpenDevice } from '@/lib/open-device'
import { clientIp, isRedisConfigured, notConfigured } from '@/lib/redis'

export async function POST(request: Request) {
  if (!isRedisConfigured) return notConfigured()
  const body = (await request.json().catch(() => ({}))) as {
    name?: unknown
    id?: unknown
    side?: unknown
    lang?: unknown
    tz?: unknown
    screen?: unknown
  }
  const name = typeof body.name === 'string' ? body.name : ''
  if (!name.trim()) return Response.json({ error: 'Thiếu tên' }, { status: 400 })
  const id = typeof body.id === 'string' ? body.id.trim().slice(0, 80) : ''
  const side = body.side === 'groom' || body.side === 'bride' ? body.side : null
  try {
    if (!(await allowOpen(clientIp(request)))) return Response.json({ ok: false }, { status: 429 })
    const device = readOpenDevice(request, { lang: body.lang, tz: body.tz, screen: body.screen })
    return Response.json({ ok: await recordOpen(name, id, side, device) })
  } catch {
    return Response.json({ error: 'Không ghi nhận được' }, { status: 502 })
  }
}
