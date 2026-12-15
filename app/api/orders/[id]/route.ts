import { NextResponse } from 'next/server'
import { isAdminAuthorized } from '@/lib/admin-auth'
import { deleteOrder, updateOrder, type UpdateOrderInput } from '@/lib/orders-store'

export const dynamic = 'force-dynamic'

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isAdminAuthorized())) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 })
  }
  try {
    const { id } = await context.params
    const body = (await request.json()) as UpdateOrderInput
    const updated = await updateOrder(id, body)
    if (!updated) {
      return NextResponse.json({ error: `Order ${id} not found.` }, { status: 404 })
    }
    return NextResponse.json({ order: updated })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update order.'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isAdminAuthorized())) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 })
  }
  try {
    const { id } = await context.params
    const deleted = await deleteOrder(id)
    if (!deleted) {
      return NextResponse.json({ error: `Order ${id} not found.` }, { status: 404 })
    }
    return NextResponse.json({ deleted: true, id })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete order.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
