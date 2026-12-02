import { clearGuestSent, deleteGuest, markGuestSent, setGuestSide, updateGuestContact } from '@/lib/guest-store'
import { withAdmin } from '@/lib/redis'

export async function POST(request: Request, { params }: { params: Promise<{ key: string }> }) {
  return withAdmin(
    request,
    async () => {
      const { key } = await params
      const body = (await request.json().catch(() => ({}))) as {
        sent?: unknown
        side?: unknown
        name?: unknown
        phone?: unknown
      }
      if ('name' in body || 'phone' in body) {
        const result = await updateGuestContact(key, { name: body.name, phone: body.phone })
        if (!result.ok) {
          const status = result.error === 'Không tìm thấy khách' ? 404 : 400
          return Response.json({ error: result.error }, { status })
        }
        return Response.json({ ok: true, name: result.name, phone: result.phone })
      }
      if ('side' in body) {
        if (body.side !== null && body.side !== '' && body.side !== 'groom' && body.side !== 'bride') {
          return Response.json({ error: 'Nhà chưa đúng' }, { status: 400 })
        }
        const side = body.side === 'groom' || body.side === 'bride' ? body.side : null
        const changed = await setGuestSide(key, side)
        return changed ? Response.json({ ok: true }) : Response.json({ error: 'Không tìm thấy khách' }, { status: 404 })
      }
      const ok = body.sent === false ? await clearGuestSent(key) : await markGuestSent(key)
      return ok ? Response.json({ ok: true }) : Response.json({ error: 'Không tìm thấy khách' }, { status: 404 })
    },
    'Không cập nhật được khách',
  )
}

export async function DELETE(request: Request, { params }: { params: Promise<{ key: string }> }) {
  return withAdmin(
    request,
    async () => {
      const { key } = await params
      return (await deleteGuest(key))
        ? Response.json({ ok: true })
        : Response.json({ error: 'Không tìm thấy khách' }, { status: 404 })
    },
    'Không xoá được khách',
  )
}
