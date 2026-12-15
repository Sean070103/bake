import { NextResponse } from 'next/server'
import type { OrderStatus } from '@/lib/bakery'
import { isAdminAuthorized } from '@/lib/admin-auth'
import { bulkUpdateOrderStatus } from '@/lib/orders-store'

export const dynamic = 'force-dynamic'

export async function PATCH(request: Request) {
  if (!(await isAdminAuthorized())) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 })
  }
  try {
    const body = (await request.json()) as {
      ids?: string[]
      orderStatus?: OrderStatus
    }
    if (!Array.isArray(body.ids) || body.ids.length === 0 || !body.orderStatus) {
      return NextResponse.json(
        { error: 'Order IDs and target orderStatus are required.' },
        { status: 400 },
      )
    }
    const updatedCount = await bulkUpdateOrderStatus(body.ids, body.orderStatus)
    return NextResponse.json({ updatedCount })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Bulk update failed.'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
