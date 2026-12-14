export type CookieCategory = 'classic' | 'premium'

export type CookieProduct = {
  id: string
  name: string
  note: string
  unitPrice: number
  priceLabel: string
  category: CookieCategory
  image: string
  alt: string
  label: string
}

export type BoxSize = 4 | 6

export type BundleTier = 'Classic Assorted' | 'Premium Assorted' | 'Soft Bakes Bundle'

export type BoxSlotEvaluation = {
  size: BoxSize
  filledCount: number
  isComplete: boolean
  classicCount: number
  premiumCount: number
  menuTotal: number
  bundleTier: BundleTier | null
  bundlePrice: number | null
  savings: number
  items: {
    product: CookieProduct
    quantity: number
  }[]
}

export type FulfillmentType = 'pickup' | 'delivery'

export type DeliveryZoneId =
  | 'pickup'
  | 'within_3km'
  | '3_to_6km'
  | '6_to_10km'
  | '10_to_15km'
  | 'over_15km'

export type DeliveryZone = {
  id: DeliveryZoneId
  label: string
  rangeLabel: string
  fee: number
  description: string
}

export type PaymentMethod = 'gcash' | 'cash'

export type PaymentStatus = 'unpaid' | 'pending_verification' | 'paid' | 'refunded'

export type OrderStatus = 'new' | 'confirmed' | 'baking' | 'ready' | 'completed' | 'cancelled'

export type PaymentEvent = {
  id: string
  createdAt: string
  previousStatus: PaymentStatus | null
  newStatus: PaymentStatus
  amount: number
  paymentMethod: PaymentMethod
  reference: string
  note: string
}

export type OrderBoxCookie = {
  name: string
  category: CookieCategory
  unitPrice: number
  quantity: number
}

export type OrderBox = {
  id: string
  size: BoxSize
  bundleName: BundleTier
  bundlePrice: number
  menuTotal: number
  cookies: OrderBoxCookie[]
}

export type Order = {
  id: string
  createdAt: string
  updatedAt: string
  customerName: string
  contact: string
  email: string
  fulfillmentType: FulfillmentType
  deliveryZone?: DeliveryZoneId
  distanceKm?: number | null
  deliveryAddress: string
  deliveryDate: string
  notes: string
  boxes: OrderBox[]
  subtotal: number
  deliveryFee: number
  totalAmount: number
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  amountPaid: number
  paymentReference: string
  paymentReceiptUrl?: string
  paidAt: string | null
  orderStatus: OrderStatus
  paymentEvents?: PaymentEvent[]
}

export const PRODUCTS: CookieProduct[] = [
  {
    id: 'classic-crumble',
    name: 'The Classic Crumble',
    note: 'Classic chocolate chip goodness with golden edges and a soft, chewy center.',
    unitPrice: 60,
    priceLabel: '₱ 60',
    category: 'classic',
    image: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-D67JPXwwMak8OmDrkWIiNU4Apqy8aE.png',
    alt: 'Golden chocolate chip cookie with a soft, chewy center',
    label: 'THE CLASSIC',
  },
  {
    id: 'brown-butter-noir',
    name: 'Brown Butter Noir',
    note: 'Nutty browned butter, rich chocolate, and an irresistibly chewy bite.',
    unitPrice: 60,
    priceLabel: '₱ 60',
    category: 'classic',
    image: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-HjgOt6qpTRpom04Yn0XZI1XAL2XLPW.png',
    alt: 'Brown butter chocolate cookie with generous chocolate chunks',
    label: 'A LITTLE DECADENT',
  },
  {
    id: 'midnight-double',
    name: 'Midnight Double',
    note: 'Rich, chocolatey, and irresistibly fudgy in every bite.',
    unitPrice: 60,
    priceLabel: '₱ 60',
    category: 'classic',
    image: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-KMEOZYJ6L6dknM4MDtGznIj2SbCNtI.png',
    alt: 'Deep chocolate double chocolate chip cookie',
    label: 'CHOCOLATE LOVERS',
  },
  {
    id: 'crimson-kiss',
    name: 'Crimson Kiss',
    note: 'Soft red velvet goodness with a rich, creamy cheesecake center.',
    unitPrice: 70,
    priceLabel: '₱ 70',
    category: 'premium',
    image: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-Dn76MgLILKTmhbyRRnm9eFdNn9EFMW.png',
    alt: 'Red velvet cheesecake cookie topped with cream cheese frosting',
    label: 'PREMIUM FAVORITE',
  },
  {
    id: 'campfire-dream',
    name: 'Campfire Dream',
    note: 'Chocolate, gooey marshmallows, and graham goodness in every bite.',
    unitPrice: 70,
    priceLabel: '₱ 70',
    category: 'premium',
    image: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-ia26S6vrmferzI8epGCFDDWs32HXnB.png',
    alt: 'Golden s’mores cookie with toasted marshmallow and melted chocolate',
    label: 'A LITTLE NOSTALGIA',
  },
  {
    id: 'matcha-berry-bliss',
    name: 'Matcha-Berry Bliss',
    note: 'Earthy matcha paired with sweet, fruity strawberry-cream cheese frosting.',
    unitPrice: 70,
    priceLabel: '₱ 70',
    category: 'premium',
    image: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-U64sKxn8zmCbNMPGpsuW8LuqvRW5W7.png',
    alt: 'Matcha cookie topped with a swirl of pink strawberry frosting',
    label: 'A SOFT SPOT FOR MATCHA',
  },
]

export const BUNDLE_PRICING: Record<BundleTier, Record<BoxSize, number>> = {
  'Classic Assorted': { 4: 199, 6: 289 },
  'Soft Bakes Bundle': { 4: 219, 6: 319 },
  'Premium Assorted': { 4: 239, 6: 349 },
}

export function findProductByName(name: string): CookieProduct | undefined {
  return PRODUCTS.find((product) => product.name === name)
}

/**
 * Evaluates a box's selected cookie slots (allowing repeat flavors up to `size`)
 * and determines the matching bundle tier, official bundle price, and savings.
 */
export function evaluateBox(size: BoxSize, selectedNames: string[]): BoxSlotEvaluation {
  const cappedNames = selectedNames.slice(0, size)
  const counts = new Map<string, number>()
  const orderedProducts: CookieProduct[] = []

  for (const name of cappedNames) {
    const product = findProductByName(name)
    if (!product) continue
    if (!counts.has(product.name)) {
      counts.set(product.name, 0)
      orderedProducts.push(product)
    }
    counts.set(product.name, (counts.get(product.name) ?? 0) + 1)
  }

  let classicCount = 0
  let premiumCount = 0
  let menuTotal = 0

  const items = orderedProducts.map((product) => {
    const quantity = counts.get(product.name) ?? 0
    if (product.category === 'classic') {
      classicCount += quantity
    } else {
      premiumCount += quantity
    }
    menuTotal += product.unitPrice * quantity
    return { product, quantity }
  })

  const filledCount = classicCount + premiumCount
  const isComplete = filledCount === size

  let bundleTier: BundleTier | null = null
  if (filledCount > 0) {
    if (classicCount > 0 && premiumCount === 0) {
      bundleTier = 'Classic Assorted'
    } else if (premiumCount > 0 && classicCount === 0) {
      bundleTier = 'Premium Assorted'
    } else {
      bundleTier = 'Soft Bakes Bundle'
    }
  }

  const bundlePrice = isComplete && bundleTier ? BUNDLE_PRICING[bundleTier][size] : null
  const savings = bundlePrice !== null ? Math.max(0, menuTotal - bundlePrice) : 0

  return {
    size,
    filledCount,
    isComplete,
    classicCount,
    premiumCount,
    menuTotal,
    bundleTier,
    bundlePrice,
    savings,
    items,
  }
}

export function getPresetSlots(tier: BundleTier, size: BoxSize): string[] {
  const classics = PRODUCTS.filter((p) => p.category === 'classic').map((p) => p.name)
  const premiums = PRODUCTS.filter((p) => p.category === 'premium').map((p) => p.name)

  if (tier === 'Classic Assorted') {
    return size === 4
      ? [classics[0], classics[1], classics[2], classics[0]]
      : [classics[0], classics[0], classics[1], classics[1], classics[2], classics[2]]
  }
  if (tier === 'Premium Assorted') {
    return size === 4
      ? [premiums[0], premiums[1], premiums[2], premiums[0]]
      : [premiums[0], premiums[0], premiums[1], premiums[1], premiums[2], premiums[2]]
  }
  // Soft Bakes Bundle: balanced mix of classic & premium
  return size === 4
    ? [classics[0], classics[1], premiums[0], premiums[1]]
    : [classics[0], classics[1], classics[2], premiums[0], premiums[1], premiums[2]]
}

export function formatPeso(amount: number): string {
  return `₱ ${amount.toLocaleString('en-PH')}`
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  gcash: 'GCash',
  cash: 'Cash',
}

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Unpaid',
  pending_verification: 'Pending Verification',
  paid: 'Paid',
  refunded: 'Refunded',
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'New',
  confirmed: 'Confirmed',
  baking: 'Baking',
  ready: 'Ready',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const NEXT_ORDER_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  new: 'confirmed',
  confirmed: 'baking',
  baking: 'ready',
  ready: 'completed',
}

export const DELIVERY_ZONES: DeliveryZone[] = [
  {
    id: 'pickup',
    label: 'Pickup / Meetup',
    rangeLabel: '0 km',
    fee: 0,
    description: 'Pick up your box — free',
  },
  {
    id: 'within_3km',
    label: 'Within 3 km',
    rangeLabel: '0–3 km',
    fee: 50,
    description: 'Same neighborhood',
  },
  {
    id: '3_to_6km',
    label: '3 – 6 km',
    rangeLabel: '3–6 km',
    fee: 80,
    description: 'Nearby area',
  },
  {
    id: '6_to_10km',
    label: '6 – 10 km',
    rangeLabel: '6–10 km',
    fee: 120,
    description: 'Adjacent city',
  },
  {
    id: '10_to_15km',
    label: '10 – 15 km',
    rangeLabel: '10–15 km',
    fee: 160,
    description: 'Extended metro',
  },
  {
    id: 'over_15km',
    label: '15+ km',
    rangeLabel: '15+ km',
    fee: 220,
    description: 'Outer metro',
  },
]

export const STORE_ORIGIN = {
  address: '1359, Kingsrow Subdivision, San Pablo City, Laguna',
  shortLabel: '1359 Kingsrow Subd., San Pablo City',
  lat: 14.0725,
  lng: 121.3228,
} as const

export function getDeliveryZone(id?: string | null): DeliveryZone {
  return DELIVERY_ZONES.find((z) => z.id === id) ?? DELIVERY_ZONES[0]
}

export function getDeliveryZoneForKm(km: number): DeliveryZone {
  if (!Number.isFinite(km) || km <= 0) return DELIVERY_ZONES[0]
  if (km <= 3) return DELIVERY_ZONES[1]
  if (km <= 6) return DELIVERY_ZONES[2]
  if (km <= 10) return DELIVERY_ZONES[3]
  if (km <= 15) return DELIVERY_ZONES[4]
  return DELIVERY_ZONES[5]
}

export function calculateDeliveryFeeForKm(km: number): number {
  if (!Number.isFinite(km) || km <= 0) return 0
  if (km <= 3) return 50
  if (km <= 6) return 80
  if (km <= 10) return 120
  if (km <= 15) return 160
  // 15+ km: base ₱220 up to 20 km, then +₱10/km rounded to nearest ₱10
  if (km <= 20) return 220
  return Math.round((220 + (km - 20) * 10) / 10) * 10
}

export const PAYMENT_INSTRUCTIONS: Record<
  PaymentMethod,
  { title: string; accountName: string; accountNumber: string; note: string }
> = {
  gcash: {
    title: 'Scan to pay via GCash',
    accountName: 'PE**R SI***N C.',
    accountNumber: '0991 337 ••••',
    note: 'Scan the QR code below using GCash or InstaPay, send the exact total, and enter your reference # so we can verify right away.',
  },
  cash: {
    title: 'Cash Payment',
    accountName: 'Pay upon handoff',
    accountNumber: 'Exact cash appreciated',
    note: 'No upfront reference needed — settle in cash when you receive your cookies.',
  },
}
