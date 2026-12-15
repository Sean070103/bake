import { promises as fs } from 'fs'
import path from 'path'
import {
  BITE_TREATS,
  type BoxSize,
  CHRISTMAS_TAG_PRICE,
  type DeliveryZoneId,
  type FulfillmentType,
  type Order,
  type OrderBox,
  type OrderBoxCookie,
  type OrderStatus,
  type PaymentEvent,
  type PaymentMethod,
  type PaymentStatus,
  PRODUCTS,
  evaluateBox,
  findBiteTreat,
} from '@/lib/bakery'
import { getSupabaseAdminClient, isSupabaseConfigured } from '@/lib/supabase/server'

const DATA_DIR = path.join(process.cwd(), 'data')
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json')

export type StorageBackend = 'supabase' | 'local-json'

export type CreateBoxInput = {
  size: BoxSize
  selectedNames: string[]
  kind?: 'cookie-box' | 'bite-tub'
  biteId?: string
  christmasTag?: boolean
}

export type CreateOrderInput = {
  customerName: string
  contact: string
  email?: string
  fulfillmentType?: FulfillmentType
  deliveryZone?: DeliveryZoneId
  distanceKm?: number | null
  deliveryAddress?: string
  deliveryDate?: string
  notes?: string
  boxes: CreateBoxInput[]
  deliveryFee?: number
  paymentMethod: PaymentMethod
  paymentReference?: string
  paymentReceiptUrl?: string
  paymentStatus?: PaymentStatus
  amountPaid?: number
  orderStatus?: OrderStatus
}

export type UpdateOrderInput = {
  paymentStatus?: PaymentStatus
  paymentMethod?: PaymentMethod
  amountPaid?: number
  paymentReference?: string
  paymentReceiptUrl?: string
  paidAt?: string | null
  orderStatus?: OrderStatus
  deliveryZone?: DeliveryZoneId
  distanceKm?: number | null
  deliveryFee?: number
  deliveryDate?: string
  deliveryAddress?: string
  notes?: string
}

export type DashboardMetrics = {
  totalOrders: number
  activeOrders: number
  completedOrders: number
  cancelledOrders: number
  collectedRevenue: number
  pendingVerificationAmount: number
  unpaidAmount: number
  refundedAmount: number
  totalOrderValue: number
  paidCount: number
  pendingVerificationCount: number
  unpaidCount: number
  paymentsByMethod: Record<PaymentMethod, { count: number; total: number; collected: number }>
  ordersByStatus: Record<OrderStatus, number>
  cookiesToBakeTotal: number
  cookiesToBakeByFlavor: { name: string; category: 'classic' | 'premium'; quantity: number }[]
}

export function getStorageBackend(): StorageBackend {
  return isSupabaseConfigured() ? 'supabase' : 'local-json'
}

function buildBoxFromInput(input: CreateBoxInput, index: number): OrderBox {
  if (input.kind === 'bite-tub' || input.biteId) {
    const lookupKey = input.biteId || input.selectedNames?.[0] || BITE_TREATS[0].id
    const bite = findBiteTreat(lookupKey)
    if (!bite) {
      throw new Error(`Item #${index + 1} references an unknown Snackable Bite Tub.`)
    }
    const hasTag = Boolean(input.christmasTag)
    const tubPrice = bite.unitPrice + (hasTag ? CHRISTMAS_TAG_PRICE : 0)
    return {
      id: `BOX-${index + 1}`,
      size: 1,
      bundleName: 'Snackable Bite Tub',
      bundlePrice: tubPrice,
      menuTotal: tubPrice,
      cookies: [
        {
          name: `${bite.name} (${bite.countLabel})${hasTag ? ' + Christmas Tag' : ''}`,
          category: bite.id === 'shreks-bites' ? 'premium' : 'classic',
          unitPrice: tubPrice,
          quantity: 1,
        },
      ],
    }
  }

  if (input.size !== 1 && input.size !== 4 && input.size !== 6) {
    throw new Error(`Invalid box size: ${input.size}. Must be 1 (Solo), 4, or 6.`)
  }
  if (!Array.isArray(input.selectedNames) || input.selectedNames.length !== input.size) {
    throw new Error(`Box #${index + 1} must contain exactly ${input.size} cookie(s).`)
  }

  const evaluation = evaluateBox(input.size, input.selectedNames)
  if (!evaluation.isComplete || !evaluation.bundleTier || evaluation.bundlePrice === null) {
    throw new Error(`Box #${index + 1} has invalid cookie selections.`)
  }

  return {
    id: `BOX-${index + 1}`,
    size: input.size,
    bundleName: evaluation.bundleTier,
    bundlePrice: evaluation.bundlePrice,
    menuTotal: evaluation.menuTotal,
    cookies: evaluation.items.map((item) => ({
      name: item.product.name,
      category: item.product.category,
      unitPrice: item.product.unitPrice,
      quantity: item.quantity,
    })),
  }
}

function createEventRecord(params: {
  createdAt?: string
  previousStatus: PaymentStatus | null
  newStatus: PaymentStatus
  amount: number
  paymentMethod: PaymentMethod
  reference: string
  note: string
}): PaymentEvent {
  return {
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: params.createdAt ?? new Date().toISOString(),
    previousStatus: params.previousStatus,
    newStatus: params.newStatus,
    amount: params.amount,
    paymentMethod: params.paymentMethod,
    reference: params.reference,
    note: params.note,
  }
}

async function ensureLocalStoreFile(): Promise<Order[]> {
  await fs.mkdir(DATA_DIR, { recursive: true })
  try {
    const raw = await fs.readFile(ORDERS_FILE, 'utf8')
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return parsed as Order[]
    }
  } catch {
    // Initialize empty orders list when missing or unreadable
  }
  await writeLocalOrdersFile([])
  return []
}

async function writeLocalOrdersFile(orders: Order[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true })
  const payload = JSON.stringify(orders, null, 2)
  const tempFile = `${ORDERS_FILE}.${process.pid}.${Date.now()}.tmp`
  await fs.writeFile(tempFile, payload, 'utf8')
  try {
    await fs.rename(tempFile, ORDERS_FILE)
  } catch {
    await fs.writeFile(ORDERS_FILE, payload, 'utf8')
    await fs.unlink(tempFile).catch(() => {})
  }
}

function nextLocalOrderId(orders: Order[]): string {
  let maxNumber = 1000
  for (const order of orders) {
    const match = /^SB-(\d+)$/.exec(order.id)
    if (match) {
      const n = Number(match[1])
      if (Number.isFinite(n) && n > maxNumber) {
        maxNumber = n
      }
    }
  }
  return `SB-${maxNumber + 1}`
}

type SupabaseOrderRow = {
  id: string
  created_at: string
  updated_at: string
  customer_name: string
  contact: string
  email: string
  fulfillment_type: FulfillmentType
  delivery_zone?: DeliveryZoneId
  distance_km?: number | null
  delivery_address: string
  delivery_date: string
  notes: string
  subtotal: number
  delivery_fee: number
  total_amount: number
  payment_method: PaymentMethod
  payment_status: PaymentStatus
  amount_paid: number
  payment_reference: string
  payment_receipt_url?: string
  paid_at: string | null
  order_status: OrderStatus
  order_boxes?: Array<{
    id?: string
    box_label?: string
    size: BoxSize
    bundle_name: OrderBox['bundleName']
    bundle_price: number
    menu_total: number
    cookies: OrderBoxCookie[]
    sort_order?: number
  }>
  payment_events?: Array<{
    id: string
    created_at: string
    previous_status: PaymentStatus | null
    new_status: PaymentStatus
    amount: number
    payment_method: PaymentMethod
    reference: string
    note: string
  }>
}

function boxIndexValue(label?: string): number {
  const match = /(\d+)$/.exec(label ?? '')
  return match ? Number(match[1]) : 0
}

function mapSupabaseRowToOrder(row: SupabaseOrderRow): Order {
  const boxes = [...(row.order_boxes ?? [])]
    .sort((a, b) => {
      if (typeof a.sort_order === 'number' && typeof b.sort_order === 'number') {
        return a.sort_order - b.sort_order
      }
      return boxIndexValue(a.box_label) - boxIndexValue(b.box_label)
    })
    .map((b, idx) => ({
      id: b.box_label || b.id || `BOX-${idx + 1}`,
      size: b.size,
      bundleName: b.bundle_name,
      bundlePrice: b.bundle_price,
      menuTotal: b.menu_total,
      cookies: b.cookies,
    }))

  const paymentEvents = [...(row.payment_events ?? [])]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map((evt) => ({
      id: evt.id,
      createdAt: evt.created_at,
      previousStatus: evt.previous_status,
      newStatus: evt.new_status,
      amount: evt.amount,
      paymentMethod: evt.payment_method === 'cash' ? ('cash' as const) : ('gcash' as const),
      reference: evt.reference,
      note: evt.note,
    }))

  return {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    customerName: row.customer_name,
    contact: row.contact,
    email: row.email,
    fulfillmentType: row.fulfillment_type,
    deliveryZone: row.delivery_zone ?? 'pickup',
    distanceKm: row.distance_km ?? null,
    deliveryAddress: row.delivery_address,
    deliveryDate: row.delivery_date,
    notes: row.notes,
    boxes,
    subtotal: row.subtotal,
    deliveryFee: row.delivery_fee,
    totalAmount: row.total_amount,
    paymentMethod: row.payment_method === 'cash' ? 'cash' : 'gcash',
    paymentStatus: row.payment_status,
    amountPaid: row.amount_paid,
    paymentReference: row.payment_reference,
    paymentReceiptUrl: row.payment_receipt_url ?? '',
    paidAt: row.paid_at,
    orderStatus: row.order_status,
    paymentEvents,
  }
}

export async function listOrders(): Promise<Order[]> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdminClient()
    const { data, error } = await supabase
      .from('orders')
      .select('*, order_boxes(*), payment_events(*)')
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Supabase listOrders failed: ${error.message}`)
    }
    return (data as SupabaseOrderRow[]).map(mapSupabaseRowToOrder)
  }

  const orders = await ensureLocalStoreFile()
  return [...orders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )
}

export async function createOrder(input: CreateOrderInput): Promise<Order> {
  const customerName = input.customerName?.trim()
  const contact = input.contact?.trim()
  if (!customerName) {
    throw new Error('Customer name is required.')
  }
  if (!contact) {
    throw new Error('Phone number or Instagram handle is required.')
  }
  if (!Array.isArray(input.boxes) || input.boxes.length === 0) {
    throw new Error('At least one complete cookie box is required.')
  }

  const boxes = input.boxes.map((box, index) => buildBoxFromInput(box, index))
  const subtotal = boxes.reduce((sum, box) => sum + box.bundlePrice, 0)

  const deliveryAddress = (input.deliveryAddress ?? '').trim()
  const distanceKm = null
  const deliveryFee = 0
  const fulfillmentType: FulfillmentType =
    deliveryAddress && !deliveryAddress.toLowerCase().startsWith('pickup') ? 'delivery' : 'pickup'

  const totalAmount = subtotal
  const paymentReference = (input.paymentReference ?? '').trim()
  const paymentReceiptUrl = (input.paymentReceiptUrl ?? '').trim()
  const paymentMethod: PaymentMethod = input.paymentMethod === 'cash' ? 'cash' : 'gcash'

  let paymentStatus: PaymentStatus = input.paymentStatus ?? 'unpaid'
  if (
    !input.paymentStatus &&
    paymentMethod !== 'cash' &&
    (paymentReference || paymentReceiptUrl)
  ) {
    paymentStatus = 'pending_verification'
  }

  const now = new Date().toISOString()
  const amountPaid =
    typeof input.amountPaid === 'number' && input.amountPaid >= 0
      ? Math.min(totalAmount, Math.round(input.amountPaid))
      : paymentStatus === 'paid'
        ? totalAmount
        : 0

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdminClient()
    const { data: insertedOrder, error: orderError } = await supabase
      .from('orders')
      .insert({
        customer_name: customerName,
        contact,
        email: (input.email ?? '').trim(),
        fulfillment_type: fulfillmentType,
        delivery_zone: 'pickup',
        distance_km: distanceKm,
        delivery_address: deliveryAddress,
        delivery_date: (input.deliveryDate ?? '').trim(),
        notes: (input.notes ?? '').trim(),
        subtotal,
        delivery_fee: deliveryFee,
        total_amount: totalAmount,
        payment_method: paymentMethod,
        payment_status: paymentStatus,
        amount_paid: amountPaid,
        payment_reference: paymentReference,
        payment_receipt_url: paymentReceiptUrl,
        paid_at: paymentStatus === 'paid' ? now : null,
        order_status: input.orderStatus ?? 'new',
      })
      .select('*')
      .single()

    if (orderError || !insertedOrder) {
      throw new Error(`Supabase createOrder failed: ${orderError?.message ?? 'Unknown error'}`)
    }

    const orderId = (insertedOrder as SupabaseOrderRow).id

    let { error: boxError } = await supabase.from('order_boxes').insert(
      boxes.map((b) => ({
        order_id: orderId,
        box_label: b.id,
        size: b.size,
        bundle_name: b.bundleName,
        bundle_price: b.bundlePrice,
        menu_total: b.menuTotal,
        cookies: b.cookies,
      })),
    )

    if (boxError && boxError.message.includes('box_label')) {
      const retry = await supabase.from('order_boxes').insert(
        boxes.map((b) => ({
          order_id: orderId,
          size: b.size,
          bundle_name: b.bundleName,
          bundle_price: b.bundlePrice,
          menu_total: b.menuTotal,
          cookies: b.cookies,
        })),
      )
      boxError = retry.error
    }

    if (boxError) {
      await supabase.from('orders').delete().eq('id', orderId)
      throw new Error(`Supabase insert boxes failed: ${boxError.message}`)
    }

    await supabase.from('payment_events').insert({
      order_id: orderId,
      previous_status: null,
      new_status: paymentStatus,
      amount: amountPaid,
      payment_method: paymentMethod,
      reference: paymentReference,
      note: paymentReceiptUrl ? 'Order created with receipt uploaded' : 'Order created',
    })

    const { data: hydrated, error: fetchError } = await supabase
      .from('orders')
      .select('*, order_boxes(*), payment_events(*)')
      .eq('id', orderId)
      .single()

    if (fetchError || !hydrated) {
      throw new Error(`Supabase reload order failed: ${fetchError?.message ?? 'Unknown error'}`)
    }

    return mapSupabaseRowToOrder(hydrated as SupabaseOrderRow)
  }

  const orders = await ensureLocalStoreFile()
  const order: Order = {
    id: nextLocalOrderId(orders),
    createdAt: now,
    updatedAt: now,
    customerName,
    contact,
    email: (input.email ?? '').trim(),
    fulfillmentType,
    deliveryZone: 'pickup',
    distanceKm,
    deliveryAddress,
    deliveryDate: (input.deliveryDate ?? '').trim(),
    notes: (input.notes ?? '').trim(),
    boxes,
    subtotal,
    deliveryFee,
    totalAmount,
    paymentMethod,
    paymentStatus,
    amountPaid,
    paymentReference,
    paymentReceiptUrl,
    paidAt: paymentStatus === 'paid' ? now : null,
    orderStatus: input.orderStatus ?? 'new',
    paymentEvents: [
      createEventRecord({
        createdAt: now,
        previousStatus: null,
        newStatus: paymentStatus,
        amount: amountPaid,
        paymentMethod,
        reference: paymentReference,
        note: paymentReceiptUrl ? 'Order created with receipt uploaded' : 'Order created',
      }),
    ],
  }

  const updated = [order, ...orders]
  await writeLocalOrdersFile(updated)
  return order
}

export async function updateOrder(id: string, patch: UpdateOrderInput): Promise<Order | null> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdminClient()
    const { data: existingRow, error: getError } = await supabase
      .from('orders')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (getError) {
      throw new Error(`Supabase lookup failed: ${getError.message}`)
    }
    if (!existingRow) return null

    const current = existingRow as SupabaseOrderRow
    const now = new Date().toISOString()

    const deliveryAddress =
      patch.deliveryAddress !== undefined
        ? patch.deliveryAddress.trim()
        : current.delivery_address
    const fulfillmentType: FulfillmentType =
      deliveryAddress && !deliveryAddress.toLowerCase().startsWith('pickup')
        ? 'delivery'
        : 'pickup'
    const deliveryZone = 'pickup'
    const deliveryFee = 0
    const totalAmount = current.subtotal

    const paymentStatus = patch.paymentStatus ?? current.payment_status
    const paymentMethod = patch.paymentMethod ?? current.payment_method
    let amountPaid =
      typeof patch.amountPaid === 'number' && patch.amountPaid >= 0
        ? Math.round(patch.amountPaid)
        : current.amount_paid
    let paidAt = patch.paidAt !== undefined ? patch.paidAt : current.paid_at

    if (patch.paymentStatus === 'paid') {
      if ((patch.amountPaid === undefined || amountPaid === 0) && current.amount_paid === 0) {
        amountPaid = totalAmount
      }
      if (!paidAt) {
        paidAt = now
      }
    } else if (patch.paymentStatus === 'unpaid' || patch.paymentStatus === 'refunded') {
      if (patch.amountPaid === undefined || current.payment_status !== patch.paymentStatus) {
        amountPaid = 0
      }
      if (patch.paidAt === undefined) {
        paidAt = null
      }
    }

    const paymentReference =
      patch.paymentReference !== undefined
        ? patch.paymentReference.trim()
        : current.payment_reference

    const paymentReceiptUrl =
      patch.paymentReceiptUrl !== undefined
        ? patch.paymentReceiptUrl.trim()
        : (current.payment_receipt_url ?? '')

    const { error: updateError } = await supabase
      .from('orders')
      .update({
        fulfillment_type: fulfillmentType,
        delivery_zone: deliveryZone,
        delivery_fee: deliveryFee,
        total_amount: totalAmount,
        payment_status: paymentStatus,
        payment_method: paymentMethod,
        amount_paid: amountPaid,
        payment_reference: paymentReference,
        payment_receipt_url: paymentReceiptUrl,
        paid_at: paidAt,
        order_status: patch.orderStatus ?? current.order_status,
        delivery_date:
          patch.deliveryDate !== undefined ? patch.deliveryDate.trim() : current.delivery_date,
        delivery_address:
          patch.deliveryAddress !== undefined
            ? patch.deliveryAddress.trim()
            : current.delivery_address,
        notes: patch.notes !== undefined ? patch.notes.trim() : current.notes,
      })
      .eq('id', id)

    if (updateError) {
      throw new Error(`Supabase updateOrder failed: ${updateError.message}`)
    }

    const paymentChanged =
      paymentStatus !== current.payment_status ||
      amountPaid !== current.amount_paid ||
      paymentReference !== current.payment_reference ||
      paymentMethod !== current.payment_method

    if (paymentChanged) {
      await supabase.from('payment_events').insert({
        order_id: id,
        previous_status: current.payment_status,
        new_status: paymentStatus,
        amount: amountPaid,
        payment_method: paymentMethod,
        reference: paymentReference,
        note:
          paymentStatus !== current.payment_status
            ? `Status updated from ${current.payment_status} to ${paymentStatus}`
            : 'Payment details updated',
      })
    }

    const { data: hydrated, error: fetchError } = await supabase
      .from('orders')
      .select('*, order_boxes(*), payment_events(*)')
      .eq('id', id)
      .single()

    if (fetchError || !hydrated) {
      throw new Error(`Supabase reload failed: ${fetchError?.message ?? 'Unknown error'}`)
    }

    return mapSupabaseRowToOrder(hydrated as SupabaseOrderRow)
  }

  const orders = await ensureLocalStoreFile()
  const index = orders.findIndex((order) => order.id === id)
  if (index === -1) return null

  const current = orders[index]
  const now = new Date().toISOString()

  const deliveryAddress =
    patch.deliveryAddress !== undefined ? patch.deliveryAddress.trim() : current.deliveryAddress
  const fulfillmentType: FulfillmentType =
    deliveryAddress && !deliveryAddress.toLowerCase().startsWith('pickup') ? 'delivery' : 'pickup'
  const deliveryZone = 'pickup'
  const deliveryFee = 0
  const totalAmount = current.subtotal

  const paymentStatus = patch.paymentStatus ?? current.paymentStatus
  const paymentMethod = patch.paymentMethod ?? current.paymentMethod
  let amountPaid =
    typeof patch.amountPaid === 'number' && patch.amountPaid >= 0
      ? Math.round(patch.amountPaid)
      : current.amountPaid

  let paidAt = patch.paidAt !== undefined ? patch.paidAt : current.paidAt

  if (patch.paymentStatus === 'paid') {
    if ((patch.amountPaid === undefined || amountPaid === 0) && current.amountPaid === 0) {
      amountPaid = totalAmount
    }
    if (!paidAt) {
      paidAt = now
    }
  } else if (patch.paymentStatus === 'unpaid' || patch.paymentStatus === 'refunded') {
    if (patch.amountPaid === undefined || current.paymentStatus !== patch.paymentStatus) {
      amountPaid = 0
    }
    if (patch.paidAt === undefined) {
      paidAt = null
    }
  }

  const paymentReference =
    patch.paymentReference !== undefined ? patch.paymentReference.trim() : current.paymentReference

  const paymentReceiptUrl =
    patch.paymentReceiptUrl !== undefined
      ? patch.paymentReceiptUrl.trim()
      : (current.paymentReceiptUrl ?? '')

  const paymentChanged =
    paymentStatus !== current.paymentStatus ||
    amountPaid !== current.amountPaid ||
    paymentReference !== current.paymentReference ||
    paymentMethod !== current.paymentMethod

  const existingEvents = current.paymentEvents ?? []
  const nextEvents = paymentChanged
    ? [
        createEventRecord({
          createdAt: now,
          previousStatus: current.paymentStatus,
          newStatus: paymentStatus,
          amount: amountPaid,
          paymentMethod,
          reference: paymentReference,
          note:
            paymentStatus !== current.paymentStatus
              ? `Status updated from ${current.paymentStatus} to ${paymentStatus}`
              : 'Payment details updated',
        }),
        ...existingEvents,
      ]
    : existingEvents

  const updatedOrder: Order = {
    ...current,
    updatedAt: now,
    fulfillmentType,
    deliveryZone,
    deliveryFee,
    totalAmount,
    paymentStatus,
    paymentMethod,
    amountPaid,
    paymentReference,
    paymentReceiptUrl,
    paidAt,
    orderStatus: patch.orderStatus ?? current.orderStatus,
    deliveryDate: patch.deliveryDate !== undefined ? patch.deliveryDate.trim() : current.deliveryDate,
    deliveryAddress:
      patch.deliveryAddress !== undefined ? patch.deliveryAddress.trim() : current.deliveryAddress,
    notes: patch.notes !== undefined ? patch.notes.trim() : current.notes,
    paymentEvents: nextEvents,
  }

  const nextOrders = [...orders]
  nextOrders[index] = updatedOrder
  await writeLocalOrdersFile(nextOrders)
  return updatedOrder
}

export async function bulkUpdateOrderStatus(
  ids: string[],
  orderStatus: OrderStatus,
): Promise<number> {
  if (!Array.isArray(ids) || ids.length === 0) return 0

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdminClient()
    const { data, error } = await supabase
      .from('orders')
      .update({ order_status: orderStatus })
      .in('id', ids)
      .select('id')

    if (error) {
      throw new Error(`Supabase bulkUpdate failed: ${error.message}`)
    }
    return data?.length ?? 0
  }

  const orders = await ensureLocalStoreFile()
  const idSet = new Set(ids)
  const now = new Date().toISOString()
  let updatedCount = 0

  const nextOrders = orders.map((order) => {
    if (!idSet.has(order.id)) return order
    updatedCount += 1
    return {
      ...order,
      orderStatus,
      updatedAt: now,
    }
  })

  if (updatedCount > 0) {
    await writeLocalOrdersFile(nextOrders)
  }
  return updatedCount
}

export async function deleteOrder(id: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdminClient()
    const { data, error } = await supabase
      .from('orders')
      .delete()
      .eq('id', id)
      .select('id')

    if (error) {
      throw new Error(`Supabase deleteOrder failed: ${error.message}`)
    }
    return (data?.length ?? 0) > 0
  }

  const orders = await ensureLocalStoreFile()
  const nextOrders = orders.filter((order) => order.id !== id)
  if (nextOrders.length === orders.length) return false
  await writeLocalOrdersFile(nextOrders)
  return true
}

function normalizeContact(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function normalizePhoneTail(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (digits.startsWith('63') && digits.length >= 12) {
    return digits.slice(2)
  }
  if (digits.startsWith('0') && digits.length >= 10) {
    return digits.slice(1)
  }
  return digits
}

function contactMatchesOrder(order: Order, rawContact: string): boolean {
  const contactNorm = normalizeContact(rawContact)
  const storedContact = normalizeContact(order.contact)
  const storedEmail = normalizeContact(order.email)

  if (
    storedContact.includes(contactNorm) ||
    contactNorm.includes(storedContact) ||
    (storedEmail && storedEmail === contactNorm)
  ) {
    return true
  }

  const inputDigits = normalizePhoneTail(rawContact)
  const storedDigits = normalizePhoneTail(order.contact)
  if (inputDigits.length >= 7 && storedDigits.length >= 7) {
    return storedDigits.endsWith(inputDigits) || inputDigits.endsWith(storedDigits)
  }

  return false
}

export async function trackCustomerOrder(
  orderIdInput: string,
  contactInput: string,
): Promise<Order | null> {
  const cleaned = orderIdInput.trim().replace(/^#+/, '').toUpperCase()
  const orderId = /^\d+$/.test(cleaned) ? `SB-${cleaned}` : cleaned
  const contactNorm = normalizeContact(contactInput)
  if (!orderId || contactNorm.length < 3) return null

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdminClient()
    const { data, error } = await supabase
      .from('orders')
      .select('*, order_boxes(*), payment_events(*)')
      .ilike('id', orderId)
      .maybeSingle()

    if (error) {
      throw new Error(`Supabase trackCustomerOrder failed: ${error.message}`)
    }
    if (!data) return null
    const match = mapSupabaseRowToOrder(data as SupabaseOrderRow)
    return contactMatchesOrder(match, contactInput) ? match : null
  }

  const orders = await ensureLocalStoreFile()
  const match = orders.find((order) => order.id.toUpperCase() === orderId)
  if (!match) return null

  return contactMatchesOrder(match, contactInput) ? match : null
}

export function computeDashboardMetrics(orders: Order[]): DashboardMetrics {
  const ordersByStatus: Record<OrderStatus, number> = {
    new: 0,
    confirmed: 0,
    baking: 0,
    ready: 0,
    completed: 0,
    cancelled: 0,
  }

  const paymentsByMethod: Record<PaymentMethod, { count: number; total: number; collected: number }> = {
    gcash: { count: 0, total: 0, collected: 0 },
    cash: { count: 0, total: 0, collected: 0 },
  }

  const bakeMap = new Map<string, number>()
  for (const p of PRODUCTS) {
    bakeMap.set(p.name, 0)
  }

  let collectedRevenue = 0
  let pendingVerificationAmount = 0
  let unpaidAmount = 0
  let refundedAmount = 0
  let totalOrderValue = 0
  let paidCount = 0
  let pendingVerificationCount = 0
  let unpaidCount = 0

  for (const order of orders) {
    ordersByStatus[order.orderStatus] += 1

    const normalizedMethod: PaymentMethod = order.paymentMethod === 'cash' ? 'cash' : 'gcash'
    const methodBucket = paymentsByMethod[normalizedMethod]
    if (methodBucket && order.orderStatus !== 'cancelled') {
      methodBucket.count += 1
      methodBucket.total += order.totalAmount
      if (order.paymentStatus === 'paid') {
        methodBucket.collected += order.amountPaid > 0 ? order.amountPaid : order.totalAmount
      }
    }

    if (order.orderStatus !== 'cancelled') {
      totalOrderValue += order.totalAmount
    }

    if (order.paymentStatus === 'paid') {
      paidCount += 1
      collectedRevenue += order.amountPaid > 0 ? order.amountPaid : order.totalAmount
    } else if (order.paymentStatus === 'pending_verification') {
      pendingVerificationCount += 1
      pendingVerificationAmount += order.totalAmount
    } else if (order.paymentStatus === 'unpaid' && order.orderStatus !== 'cancelled') {
      unpaidCount += 1
      unpaidAmount += Math.max(0, order.totalAmount - order.amountPaid)
    } else if (order.paymentStatus === 'refunded') {
      refundedAmount += order.totalAmount
    }

    if (
      order.orderStatus === 'new' ||
      order.orderStatus === 'confirmed' ||
      order.orderStatus === 'baking'
    ) {
      for (const box of order.boxes) {
        for (const cookie of box.cookies) {
          bakeMap.set(cookie.name, (bakeMap.get(cookie.name) ?? 0) + cookie.quantity)
        }
      }
    }
  }

  const cookiesToBakeByFlavor = PRODUCTS.map((p) => ({
    name: p.name,
    category: p.category,
    quantity: bakeMap.get(p.name) ?? 0,
  }))

  const cookiesToBakeTotal = cookiesToBakeByFlavor.reduce((sum, item) => sum + item.quantity, 0)

  const activeOrders =
    ordersByStatus.new + ordersByStatus.confirmed + ordersByStatus.baking + ordersByStatus.ready

  return {
    totalOrders: orders.length,
    activeOrders,
    completedOrders: ordersByStatus.completed,
    cancelledOrders: ordersByStatus.cancelled,
    collectedRevenue,
    pendingVerificationAmount,
    unpaidAmount,
    refundedAmount,
    totalOrderValue,
    paidCount,
    pendingVerificationCount,
    unpaidCount,
    paymentsByMethod,
    ordersByStatus,
    cookiesToBakeTotal,
    cookiesToBakeByFlavor,
  }
}
