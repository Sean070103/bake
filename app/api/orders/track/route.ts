import { NextResponse } from 'next/server'
import { trackCustomerOrder } from '@/lib/orders-store'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id') ?? ''
    const contact = searchParams.get('contact') ?? ''

    if (!id.trim() || !contact.trim()) {
      return NextResponse.json(
        { error: 'Please provide both your Order ID and phone/IG handle.' },
        { status: 400 },
      )
    }

    const order = await trackCustomerOrder(id, contact)
    if (!order) {
      return NextResponse.json(
        { error: 'No matching order found. Check your Order ID and contact details.' },
        { status: 404 },
      )
    }

    return NextResponse.json({
      order: {
        id: order.id,
        createdAt: order.createdAt,
        customerName: order.customerName,
        fulfillmentType: order.fulfillmentType,
        deliveryZone: order.deliveryZone,
        deliveryDate: order.deliveryDate,
        boxes: order.boxes,
        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        amountPaid: order.amountPaid,
        orderStatus: order.orderStatus,
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to look up order.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
