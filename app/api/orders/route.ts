import { NextResponse } from 'next/server'
import { isAdminAuthorized } from '@/lib/admin-auth'
import {
  computeDashboardMetrics,
  createOrder,
  getStorageBackend,
  listOrders,
  type CreateOrderInput,
} from '@/lib/orders-store'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!(await isAdminAuthorized())) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 })
  }
  try {
    const orders = await listOrders()
    const metrics = computeDashboardMetrics(orders)
    return NextResponse.json({
      orders,
      metrics,
      storageBackend: getStorageBackend(),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load orders.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CreateOrderInput
    const order = await createOrder(body)
    return NextResponse.json({ order }, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create order.'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
