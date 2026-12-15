'use client'

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  ImagePlus,
  MapPin,
  Maximize2,
  Minus,
  PackageCheck,
  Plus,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import type { PinnedLocation } from '@/components/location-map-picker'
import {
  type BiteTreat,
  type BoxSize,
  type CookieBundleTier,
  type CookieProduct,
  type Order,
  type PaymentMethod,
  BITE_TREATS,
  BUNDLE_PRICING,
  CHRISTMAS_TAG_PRICE,
  LOCATION_QUICK_HINTS,
  PAYMENT_INSTRUCTIONS,
  PAYMENT_METHOD_LABELS,
  QUICK_HINT_COORDS,
  STORE_ORIGIN,
  evaluateBox,
  findBiteTreat,
  formatBoxLabel,
  formatPeso,
  getPresetSlots,
  splitAddressAndMapUrl,
} from '@/lib/bakery'

const LocationMapPicker = dynamic(() => import('@/components/location-map-picker'), {
  ssr: false,
  loading: () => <div className="sb-map-loading">Loading interactive map...</div>,
})

type BagBox = {
  id: string
  size: BoxSize
  selectedNames: string[]
  quantity: number
}

type TubBagItem = {
  id: string
  biteId: string
  christmasTag: boolean
  quantity: number
}

type BoxBuilderProps = {
  products: CookieProduct[]
  bites?: BiteTreat[]
  presetRequest?: {
    tier: CookieBundleTier
    size: BoxSize
    nonce: number
  } | null
  addCookieRequest?: {
    name: string
    nonce: number
  } | null
  addBiteRequest?: {
    id: string
    nonce: number
  } | null
}

export function BoxBuilder({
  products,
  bites = BITE_TREATS,
  presetRequest,
  addCookieRequest,
  addBiteRequest,
}: BoxBuilderProps) {
  const [boxSize, setBoxSize] = useState<BoxSize>(4)
  const [selectedNames, setSelectedNames] = useState<string[]>([])
  const [isPacked, setIsPacked] = useState(false)
  const [currentBoxQty, setCurrentBoxQty] = useState(1)
  const [bag, setBag] = useState<BagBox[]>([])
  const [tubBag, setTubBag] = useState<TubBagItem[]>([])
  const [christmasTagForNextTub, setChristmasTagForNextTub] = useState(false)
  const [showCheckout, setShowCheckout] = useState(false)

  // Checkout form state
  const [customerName, setCustomerName] = useState('')
  const [contact, setContact] = useState('')
  const [deliveryDate, setDeliveryDate] = useState('')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [pinnedLocation, setPinnedLocation] = useState<PinnedLocation | null>(null)
  const [showMapPicker, setShowMapPicker] = useState(true)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('gcash')
  const [paymentReference, setPaymentReference] = useState('')
  const [paymentReceiptUrl, setPaymentReceiptUrl] = useState('')
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState('')
  const [receiptFileName, setReceiptFileName] = useState('')
  const [uploadingReceipt, setUploadingReceipt] = useState(false)
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [qrModalOpen, setQrModalOpen] = useState(false)
  const confirmationRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!confirmedOrder) return
    confirmationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [confirmedOrder])

  useEffect(() => {
    if (!presetRequest) return
    setBoxSize(presetRequest.size)
    setSelectedNames(getPresetSlots(presetRequest.tier, presetRequest.size))
    setCurrentBoxQty(1)
    setIsPacked(false)
    setConfirmedOrder(null)
  }, [presetRequest])

  useEffect(() => {
    if (!addCookieRequest) return
    setConfirmedOrder(null)
    setIsPacked(false)
    if (boxSize === 1) {
      setSelectedNames([addCookieRequest.name])
      return
    }
    setSelectedNames((current) => {
      if (current.length < boxSize) {
        return [...current, addCookieRequest.name]
      }
      // If Box of 4 is already full, seamlessly bump to Box of 6 when adding another treat
      if (boxSize === 4) {
        setBoxSize(6)
        return [...current, addCookieRequest.name]
      }
      return current
    })
  }, [addCookieRequest, boxSize])

  useEffect(() => {
    if (!addBiteRequest) return
    setConfirmedOrder(null)
    setTubBag((current) => {
      const existing = current.find(
        (t) => t.biteId === addBiteRequest.id && t.christmasTag === christmasTagForNextTub,
      )
      if (existing) {
        return current.map((t) =>
          t.id === existing.id ? { ...t, quantity: Math.min(20, t.quantity + 1) } : t,
        )
      }
      return [
        ...current,
        {
          id: `tub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          biteId: addBiteRequest.id,
          christmasTag: christmasTagForNextTub,
          quantity: 1,
        },
      ]
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addBiteRequest])

  const evaluation = evaluateBox(boxSize, selectedNames)
  const remainingSlots = boxSize - evaluation.filledCount

  const countByName = new Map<string, number>()
  for (const item of evaluation.items) {
    countByName.set(item.product.name, item.quantity)
  }

  function changeBoxSize(size: BoxSize) {
    setBoxSize(size)
    setSelectedNames((current) => current.slice(0, size))
    setIsPacked(false)
  }

  function addCookie(name: string) {
    if (boxSize === 1) {
      setSelectedNames([name])
      setIsPacked(false)
      return
    }
    if (selectedNames.length >= boxSize) return
    setSelectedNames((current) => {
      if (current.length >= boxSize) return current
      return [...current, name]
    })
    setIsPacked(false)
  }

  function removeOneCookie(name: string) {
    setSelectedNames((current) => {
      const idx = current.lastIndexOf(name)
      if (idx === -1) return current
      return [...current.slice(0, idx), ...current.slice(idx + 1)]
    })
    setIsPacked(false)
  }

  function removeSlotAt(index: number) {
    setSelectedNames((current) => current.filter((_, i) => i !== index))
    setIsPacked(false)
  }

  function applyPreset(tier: CookieBundleTier) {
    setSelectedNames(getPresetSlots(tier, boxSize))
    setIsPacked(false)
  }

  function clearCurrentBox() {
    setSelectedNames([])
    setCurrentBoxQty(1)
    setIsPacked(false)
  }

  function handlePackBox() {
    if (!evaluation.isComplete) return
    setIsPacked(true)
    setShowCheckout(true)
  }

  function addCurrentBoxToBagAndReset() {
    if (!evaluation.isComplete) return
    const newEntry: BagBox = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      size: boxSize,
      selectedNames: [...selectedNames],
      quantity: currentBoxQty,
    }
    setBag((current) => [...current, newEntry])
    setSelectedNames([])
    setCurrentBoxQty(1)
    setIsPacked(false)
  }

  function updateBagBoxQty(id: string, delta: number) {
    setBag((current) =>
      current.flatMap((box) => {
        if (box.id !== id) return [box]
        const nextQty = box.quantity + delta
        return nextQty <= 0 ? [] : [{ ...box, quantity: Math.min(20, nextQty) }]
      }),
    )
  }

  function removeBagBox(id: string) {
    setBag((current) => current.filter((box) => box.id !== id))
  }

  function addTubToOrder(biteId: string) {
    setConfirmedOrder(null)
    setTubBag((current) => {
      const existing = current.find(
        (t) => t.biteId === biteId && t.christmasTag === christmasTagForNextTub,
      )
      if (existing) {
        return current.map((t) =>
          t.id === existing.id ? { ...t, quantity: Math.min(20, t.quantity + 1) } : t,
        )
      }
      return [
        ...current,
        {
          id: `tub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          biteId,
          christmasTag: christmasTagForNextTub,
          quantity: 1,
        },
      ]
    })
  }

  function updateTubQty(id: string, delta: number) {
    setTubBag((current) =>
      current.flatMap((tub) => {
        if (tub.id !== id) return [tub]
        const nextQty = tub.quantity + delta
        return nextQty <= 0 ? [] : [{ ...tub, quantity: Math.min(20, nextQty) }]
      }),
    )
  }

  function toggleTubChristmasTag(id: string) {
    setTubBag((current) =>
      current.map((tub) => (tub.id === id ? { ...tub, christmasTag: !tub.christmasTag } : tub)),
    )
  }

  function removeTubFromOrder(id: string) {
    setTubBag((current) => current.filter((tub) => tub.id !== id))
  }

  const orderBoxesForCheckout: BagBox[] = [
    ...bag,
    ...(evaluation.isComplete && (isPacked || tubBag.length > 0 || bag.length > 0)
      ? [{ id: 'current-box', size: boxSize, selectedNames, quantity: currentBoxQty }]
      : []),
  ]

  const tubEvaluations = tubBag
    .map((entry) => {
      const bite = findBiteTreat(entry.biteId)
      if (!bite) return null
      const unitTotal = bite.unitPrice + (entry.christmasTag ? CHRISTMAS_TAG_PRICE : 0)
      return {
        ...entry,
        bite,
        unitTotal,
        lineTotal: unitTotal * entry.quantity,
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)

  const totalBoxCount =
    orderBoxesForCheckout.reduce((sum, item) => sum + item.quantity, 0) +
    tubEvaluations.reduce((sum, item) => sum + item.quantity, 0)

  const hasCheckoutItems = orderBoxesForCheckout.length > 0 || tubEvaluations.length > 0

  const bagEvaluations = orderBoxesForCheckout.map((b) => ({
    ...b,
    eval: evaluateBox(b.size, b.selectedNames),
  }))

  const cookieSubtotal = bagEvaluations.reduce(
    (sum, item) => sum + (item.eval.bundlePrice ?? item.eval.menuTotal) * item.quantity,
    0,
  )
  const tubSubtotal = tubEvaluations.reduce((sum, item) => sum + item.lineTotal, 0)
  const orderSubtotal = cookieSubtotal + tubSubtotal
  const orderTotal = orderSubtotal

  async function copyText(text: string, tag: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(tag)
      setTimeout(() => setCopiedId((prev) => (prev === tag ? null : prev)), 2000)
    } catch {
      // Clipboard may be unavailable in non-HTTPS contexts
    }
  }

  async function handleReceiptUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingReceipt(true)
    setSubmitError(null)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const response = await fetch('/api/receipts', {
        method: 'POST',
        body: formData,
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || 'Could not upload receipt.')
      }
      if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl)
      setReceiptPreviewUrl(URL.createObjectURL(file))
      setPaymentReceiptUrl(data.url as string)
      setReceiptFileName(file.name)
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Receipt upload failed.')
    } finally {
      setUploadingReceipt(false)
      e.target.value = ''
    }
  }

  function clearReceipt() {
    if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl)
    setReceiptPreviewUrl('')
    setPaymentReceiptUrl('')
    setReceiptFileName('')
  }

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault()
    if (!hasCheckoutItems) {
      setSubmitError('Please pack at least one cookie box, solo cookie, or bite tub first.')
      return
    }
    setSubmitting(true)
    setSubmitError(null)
    try {
      const expandedCookieBoxes = orderBoxesForCheckout.flatMap((b) =>
        Array.from({ length: b.quantity }, () => ({
          kind: 'cookie-box' as const,
          size: b.size,
          selectedNames: b.selectedNames,
        })),
      )

      const expandedTubs = tubEvaluations.flatMap((t) =>
        Array.from({ length: t.quantity }, () => ({
          kind: 'bite-tub' as const,
          size: 1 as const,
          selectedNames: [t.bite.name],
          biteId: t.bite.id,
          christmasTag: t.christmasTag,
        })),
      )

      const cleanAddress = deliveryAddress.trim()
      const addressWithPin =
        pinnedLocation && cleanAddress
          ? `${cleanAddress} (Pin: ${pinnedLocation.googleMapsUrl})`
          : pinnedLocation
            ? `Pinned home (Pin: ${pinnedLocation.googleMapsUrl})`
            : cleanAddress

      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          contact,
          deliveryDate,
          deliveryFee: 0,
          deliveryAddress: addressWithPin,
          notes,
          paymentMethod,
          paymentReference,
          paymentReceiptUrl: paymentMethod === 'gcash' ? paymentReceiptUrl : '',
          boxes: [...expandedCookieBoxes, ...expandedTubs],
        }),
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || 'Could not submit order.')
      }
      setConfirmedOrder(data.order as Order)
      setBag([])
      setTubBag([])
      setSelectedNames([])
      setCurrentBoxQty(1)
      setIsPacked(false)
      setShowCheckout(false)
      setDeliveryAddress('')
      setPinnedLocation(null)
      setPaymentReference('')
      if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl)
      setReceiptPreviewUrl('')
      setPaymentReceiptUrl('')
      setReceiptFileName('')
      setNotes('')
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setSubmitting(false)
    }
  }

  const paymentGuide = PAYMENT_INSTRUCTIONS[paymentMethod]

  function buildReceiptSummary(order: Order): string {
    const boxLines = order.boxes
      .map(
        (b, i) =>
          `Box #${i + 1} (${b.bundleName}, ${b.size} pcs - ${formatPeso(b.bundlePrice)}): ${b.cookies
            .map((c) => `${c.quantity}x ${c.name}`)
            .join(', ')}`,
      )
      .join('\n')
    return [
      `Soft Bakes Order ${order.id}`,
      `Customer: ${order.customerName} (${order.contact})`,
      boxLines,
      `Total: ${formatPeso(order.totalAmount)} via ${PAYMENT_METHOD_LABELS[order.paymentMethod]}`,
      order.paymentReference ? `Ref: ${order.paymentReference}` : '',
    ]
      .filter(Boolean)
      .join('\n')
  }

  return (
    <section className="box-builder" id="box-builder" aria-labelledby="box-builder-title">
      <div className="box-builder-head">
        <div>
          <p className="builder-eyebrow">Made your way</p>
          <h3 id="box-builder-title">Build your own box.</h3>
          <p className="builder-intro">
            Pick a box size, mix or repeat your favorite flavors, and get automatic bundle pricing.
          </p>
        </div>
        <div className="builder-head-meta">
          {(bag.length > 0 || tubEvaluations.length > 0) && (
            <span className="builder-bag-pill">
              <ShoppingBag aria-hidden="true" />
              {bag.reduce((sum, b) => sum + b.quantity, 0) +
                tubEvaluations.reduce((sum, t) => sum + t.quantity, 0)}{' '}
              {bag.reduce((sum, b) => sum + b.quantity, 0) +
                tubEvaluations.reduce((sum, t) => sum + t.quantity, 0) ===
              1
                ? 'item'
                : 'items'}{' '}
              in order
            </span>
          )}
          <span className="builder-count" aria-live="polite">
            {evaluation.filledCount} / {boxSize} cookies picked
          </span>
        </div>
      </div>

      {confirmedOrder && (
        <div
          key={confirmedOrder.id}
          ref={confirmationRef}
          className="order-confirmation is-animated"
          role="status"
          aria-live="polite"
        >
          <div className="order-confirmation-head">
            <div className="order-confirmation-title">
              <div className="conf-check-wrap" aria-hidden="true">
                <span className="conf-confetti c1" />
                <span className="conf-confetti c2" />
                <span className="conf-confetti c3" />
                <span className="conf-confetti c4" />
                <span className="conf-confetti c5" />
                <span className="conf-confetti c6" />
                <span className="conf-confetti c7" />
                <span className="conf-confetti c8" />
                <svg className="conf-check-svg" viewBox="0 0 52 52">
                  <circle className="conf-check-circle" cx="26" cy="26" r="24" fill="none" />
                  <path className="conf-check-tick" fill="none" d="M15 27l7 7 15-15" />
                </svg>
              </div>
              <div>
                <p className="builder-eyebrow">Order confirmed · Freshly queued</p>
                <h4>
                  Thank you, {confirmedOrder.customerName}! Order #{confirmedOrder.id}
                </h4>
              </div>
            </div>
            <div className="confirmation-btn-group">
              <button
                type="button"
                className="preset-chip"
                onClick={() => void copyText(buildReceiptSummary(confirmedOrder), 'receipt')}
              >
                <Copy aria-hidden="true" />
                {copiedId === 'receipt' ? 'Copied summary!' : 'Copy order summary'}
              </button>
              <button
                type="button"
                className="button button-dark"
                onClick={() => setConfirmedOrder(null)}
              >
                Build another box
              </button>
            </div>
          </div>
          <div className="order-confirmation-grid">
            <div>
              <span className="conf-label">Items ({confirmedOrder.boxes.length})</span>
              <ul>
                {confirmedOrder.boxes.map((box) => (
                  <li key={box.id}>
                    <strong>
                      {formatBoxLabel(box)} ({formatPeso(box.bundlePrice)})
                    </strong>
                    <span>{box.cookies.map((c) => `${c.quantity}× ${c.name}`).join(', ')}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <span className="conf-label">Payment &amp; Tracking</span>
              <p>
                <strong>Total:</strong> {formatPeso(confirmedOrder.totalAmount)} ·{' '}
                {PAYMENT_METHOD_LABELS[confirmedOrder.paymentMethod]}
              </p>
              <p>
                <strong>Payment status:</strong>{' '}
                {confirmedOrder.paymentStatus === 'pending_verification'
                  ? confirmedOrder.paymentReceiptUrl
                    ? 'Receipt uploaded (pending verification)'
                    : 'Reference submitted (pending verification)'
                  : confirmedOrder.paymentStatus === 'paid'
                    ? 'Paid'
                    : 'Awaiting payment'}
              </p>
              {confirmedOrder.deliveryAddress &&
                (() => {
                  const parsed = splitAddressAndMapUrl(confirmedOrder.deliveryAddress)
                  return (
                    <p>
                      <strong>Location:</strong> {parsed.addressText}
                      {parsed.mapUrl && (
                        <>
                          {' '}
                          <a
                            href={parsed.mapUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="sb-inline-map-link"
                          >
                            View on Google Maps <ExternalLink aria-hidden="true" />
                          </a>
                        </>
                      )}
                    </p>
                  )
                })()}
              {confirmedOrder.deliveryDate && (
                <p>
                  <strong>Preferred date:</strong> {confirmedOrder.deliveryDate}
                </p>
              )}
              <p className="conf-track-hint">
                Use <strong>{confirmedOrder.id}</strong> and{' '}
                <strong>{confirmedOrder.contact}</strong> in the{' '}
                <a href="#track-order">Order Tracker</a> below anytime.
              </p>
              {confirmedOrder.paymentMethod === 'gcash' &&
                confirmedOrder.paymentStatus === 'unpaid' && (
                  <div className="gcash-qr-panel is-compact">
                    <button
                      type="button"
                      className="gcash-qr-thumb"
                      onClick={() => setQrModalOpen(true)}
                      aria-label="Enlarge GCash QR code"
                    >
                      <img src="/gcash-qr.jpg" alt="Soft Bakes GCash QR code" />
                    </button>
                    <div className="gcash-qr-meta">
                      <strong>Scan to pay via GCash</strong>
                      <small>PE**R SI***N C. · 0991 337 ••••</small>
                      <div className="gcash-qr-actions">
                        <button
                          type="button"
                          className="copy-number-btn"
                          onClick={() => setQrModalOpen(true)}
                        >
                          <Maximize2 aria-hidden="true" /> Enlarge QR
                        </button>
                        <a
                          href="/gcash-qr.jpg"
                          download="soft-bakes-gcash-qr.jpg"
                          className="copy-number-btn"
                        >
                          <Download aria-hidden="true" /> Save QR
                        </a>
                      </div>
                    </div>
                  </div>
                )}
            </div>
          </div>
        </div>
      )}

      <div className="builder-layout">
        <div className="builder-controls">
          <fieldset className="box-size-picker">
            <legend>1. Choose your cookie pack</legend>
            <div className="box-size-options is-three-col">
              <button
                className={boxSize === 1 ? 'box-size-option is-selected' : 'box-size-option'}
                type="button"
                aria-pressed={boxSize === 1}
                onClick={() => changeBoxSize(1)}
              >
                <span>Solo (1 cookie)</span>
                <small>From {formatPeso(60)} · Just one treat</small>
              </button>
              {([4, 6] as const).map((size) => (
                <button
                  className={boxSize === size ? 'box-size-option is-selected' : 'box-size-option'}
                  key={size}
                  type="button"
                  aria-pressed={boxSize === size}
                  onClick={() => changeBoxSize(size)}
                >
                  <span>Box of {size}</span>
                  <small>
                    From {formatPeso(BUNDLE_PRICING['Classic Assorted'][size])} ·{' '}
                    {size === 4 ? 'A little treat' : 'More to share'}
                  </small>
                </button>
              ))}
            </div>
          </fieldset>

          {boxSize !== 1 && (
            <div className="builder-presets" aria-label="Quick bundle presets">
              <span className="presets-label">
                <Sparkles aria-hidden="true" /> Quick fill:
              </span>
              <button
                type="button"
                className="preset-chip"
                onClick={() => applyPreset('Classic Assorted')}
              >
                Classic Assorted ({formatPeso(BUNDLE_PRICING['Classic Assorted'][boxSize])})
              </button>
              <button
                type="button"
                className="preset-chip"
                onClick={() => applyPreset('Soft Bakes Bundle')}
              >
                Soft Bakes Mix ({formatPeso(BUNDLE_PRICING['Soft Bakes Bundle'][boxSize])})
              </button>
              <button
                type="button"
                className="preset-chip"
                onClick={() => applyPreset('Premium Assorted')}
              >
                Premium Assorted ({formatPeso(BUNDLE_PRICING['Premium Assorted'][boxSize])})
              </button>
              {selectedNames.length > 0 && (
                <button
                  type="button"
                  className="preset-chip preset-clear"
                  onClick={clearCurrentBox}
                >
                  <RotateCcw aria-hidden="true" /> Clear
                </button>
              )}
            </div>
          )}

          <div className="builder-flavors" role="group" aria-label="Choose cookie flavors">
            <div className="builder-flavors-heading">
              <h4>
                {boxSize === 1
                  ? '2. Pick your solo cookie'
                  : '2. Pick your cookies (repeat flavors allowed)'}
              </h4>
              <span>
                {remainingSlots === 0
                  ? boxSize === 1
                    ? 'Ready — tap pack or click another flavor to swap'
                    : 'Box full — remove one or pack your box'
                  : `${remainingSlots} ${remainingSlots === 1 ? 'slot' : 'slots'} left`}
              </span>
            </div>
            <div className="builder-cookie-grid">
              {products.map((product) => {
                const qty = countByName.get(product.name) ?? 0
                const isSelected = qty > 0
                const isBoxFull = boxSize !== 1 && evaluation.filledCount >= boxSize
                return (
                  <div
                    className={
                      isSelected ? 'builder-cookie-choice is-selected' : 'builder-cookie-choice'
                    }
                    key={product.name}
                  >
                    <button
                      type="button"
                      className="builder-cookie-main"
                      disabled={isBoxFull}
                      onClick={() => addCookie(product.name)}
                      aria-label={`Add ${product.name} to box`}
                    >
                      <img src={product.boxImage ?? product.image} alt="" loading="lazy" />
                      <span className="builder-cookie-copy">
                        <span className="builder-cookie-tier">
                          {product.category === 'classic' ? 'Classic' : 'Premium'}
                        </span>
                        <strong>{product.name}</strong>
                        <small>{product.priceLabel} / pc</small>
                      </span>
                    </button>
                    <div className="builder-qty-stepper" aria-label={`${product.name} quantity`}>
                      <button
                        type="button"
                        className="qty-btn"
                        disabled={qty === 0}
                        onClick={() => removeOneCookie(product.name)}
                        aria-label={`Remove one ${product.name}`}
                      >
                        <Minus aria-hidden="true" />
                      </button>
                      <span className="qty-value" aria-live="polite">
                        {qty}
                      </span>
                      <button
                        type="button"
                        className="qty-btn"
                        disabled={isBoxFull}
                        onClick={() => addCookie(product.name)}
                        aria-label={`Add one ${product.name}`}
                      >
                        <Plus aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="builder-action-row">
            {evaluation.isComplete && (
              <div className="box-qty-control" aria-label="Number of identical boxes">
                <span>Boxes:</span>
                <button
                  type="button"
                  className="qty-btn"
                  disabled={currentBoxQty <= 1}
                  onClick={() => setCurrentBoxQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease box quantity"
                >
                  <Minus aria-hidden="true" />
                </button>
                <span className="qty-value">{currentBoxQty}</span>
                <button
                  type="button"
                  className="qty-btn"
                  onClick={() => setCurrentBoxQty((q) => Math.min(20, q + 1))}
                  aria-label="Increase box quantity"
                >
                  <Plus aria-hidden="true" />
                </button>
              </div>
            )}
            <button
              className="button button-dark builder-pack-button"
              type="button"
              disabled={!evaluation.isComplete}
              onClick={handlePackBox}
            >
              {isPacked
                ? 'Packed with love'
                : boxSize === 1
                  ? 'Order solo cookie'
                  : 'Pack my box'}
              {isPacked ? <PackageCheck aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
            </button>
            {evaluation.isComplete && (
              <button
                className="button builder-secondary-btn"
                type="button"
                onClick={addCurrentBoxToBagAndReset}
              >
                <Plus aria-hidden="true" />{' '}
                {boxSize === 1 ? 'Add solo & pick another' : 'Add box & build another'}
              </button>
            )}
          </div>

          <div className="builder-bites-panel" role="group" aria-label="Snackable Bite Tubs">
            <div className="builder-flavors-heading">
              <h4>3. Add Snackable Bite Tubs (optional)</h4>
              <span>Order with cookies or on their own</span>
            </div>
            <label className="xmas-tag-toggle">
              <input
                type="checkbox"
                checked={christmasTagForNextTub}
                onChange={(e) => setChristmasTagForNextTub(e.target.checked)}
              />
              <span>
                <strong>Christmas gift tubs available!</strong> Add a Christmas tag for only{' '}
                <b>₱ {CHRISTMAS_TAG_PRICE}.00</b> per tub
              </span>
            </label>
            <div className="builder-bites-grid">
              {bites.map((bite) => {
                const activePrice =
                  bite.unitPrice + (christmasTagForNextTub ? CHRISTMAS_TAG_PRICE : 0)
                return (
                  <div className="builder-bite-card" key={bite.id}>
                    <img src={bite.boxImage} alt={bite.name} loading="lazy" />
                    <div className="builder-bite-info">
                      <span className="builder-cookie-tier">
                        {bite.label} · {bite.countLabel}
                      </span>
                      <strong>{bite.name}</strong>
                      <p>{bite.note}</p>
                      <div className="builder-bite-bottom">
                        <span className="builder-bite-price">₱ {activePrice}.00 / tub</span>
                        <button
                          type="button"
                          className="preset-chip is-selected"
                          onClick={() => addTubToOrder(bite.id)}
                        >
                          <Plus aria-hidden="true" /> Add tub
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <aside className="builder-preview" aria-label="Your custom cookie box">
          <div className={`builder-box ${isPacked ? 'is-packed' : ''}`}>
            <div className="builder-box-top">
              <div className="builder-box-brand">
                <span className="builder-box-seal">SB</span>
                <div>
                  <strong>Soft Bakes</strong>
                  <small>BY SIESTINE · HANDCRAFTED BOX</small>
                </div>
              </div>
              <span className="builder-box-capacity">
                {boxSize === 1
                  ? `Solo · ${evaluation.filledCount}/1`
                  : `Box of ${boxSize} · ${evaluation.filledCount}/${boxSize}`}
              </span>
            </div>

            <div className="builder-box-inner">
              <div
                className={`builder-tray ${boxSize === 6 ? 'is-large' : boxSize === 1 ? 'is-solo' : ''}`}
              >
                {Array.from({ length: boxSize }, (_, index) => {
                  const name = selectedNames[index]
                  const product = name ? products.find((item) => item.name === name) : undefined
                  return (
                    <div
                      className={product ? 'builder-box-slot has-cookie' : 'builder-box-slot'}
                      key={index}
                    >
                      <span className="builder-slot-num">0{index + 1}</span>
                      {product ? (
                        <div
                          className="builder-packed-cookie"
                          style={{ animationDelay: `${index * 70}ms` }}
                        >
                          <button
                            type="button"
                            className="slot-remove-btn"
                            onClick={() => removeSlotAt(index)}
                            aria-label={`Remove ${product.name} from slot ${index + 1}`}
                            title="Remove cookie"
                          >
                            <X aria-hidden="true" />
                          </button>
                          <img
                            src={product.boxImage ?? product.image}
                            alt={isPacked ? product.name : ''}
                          />
                          <span>{product.name}</span>
                        </div>
                      ) : (
                        <div className="builder-empty-slot" aria-hidden="true">
                          <span>+</span>
                          <small>Pick cookie</small>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="builder-box-footer">
              <span className="builder-box-ribbon" aria-hidden="true" />
              <span className="builder-box-label">SOFT BAKES · MADE FOR YOU</span>
              <span className="builder-box-ribbon" aria-hidden="true" />
            </div>
            {isPacked && <span className="builder-packed-stamp" aria-hidden="true">Packed ✓</span>}
          </div>

          <div className="builder-summary" aria-live="polite">
            <div>
              <strong>
                {evaluation.bundleTier
                  ? `${evaluation.bundleTier} · Box of ${boxSize}${currentBoxQty > 1 ? ` (×${currentBoxQty})` : ''}`
                  : 'Your box, your way.'}
              </strong>
              <span className="builder-tier-breakdown">
                {evaluation.filledCount > 0
                  ? `${evaluation.classicCount} Classic · ${evaluation.premiumCount} Premium`
                  : 'Tap any flavor or quick-fill preset'}
              </span>
            </div>
            <div className="builder-price-stack">
              {evaluation.isComplete && evaluation.bundlePrice !== null ? (
                <>
                  <strong className="bundle-final-price">
                    {formatPeso(evaluation.bundlePrice * currentBoxQty)}
                  </strong>
                  {evaluation.savings > 0 && (
                    <small className="bundle-savings">
                      Save {formatPeso(evaluation.savings * currentBoxQty)} (vs{' '}
                      {formatPeso(evaluation.menuTotal * currentBoxQty)})
                    </small>
                  )}
                </>
              ) : (
                <span>
                  {evaluation.filledCount > 0
                    ? `Subtotal ${formatPeso(evaluation.menuTotal)} · ${remainingSlots} left`
                    : `Choose ${boxSize} cookies`}
                </span>
              )}
            </div>
          </div>

          {(bag.length > 0 || tubEvaluations.length > 0) && (
            <div className="builder-bag-list">
              <div className="builder-bag-heading">
                <strong>
                  Added items (
                  {bag.reduce((s, b) => s + b.quantity, 0) +
                    tubEvaluations.reduce((s, t) => s + t.quantity, 0)}
                  )
                </strong>
                <button
                  type="button"
                  className="bag-checkout-toggle"
                  onClick={() => setShowCheckout(true)}
                >
                  Open checkout
                </button>
              </div>
              {bag.map((entry, idx) => {
                const ev = evaluateBox(entry.size, entry.selectedNames)
                const lineTotal = (ev.bundlePrice ?? ev.menuTotal) * entry.quantity
                return (
                  <div className="builder-bag-item" key={entry.id}>
                    <div>
                      <strong>
                        {entry.size === 1
                          ? `Solo Cookie #${idx + 1}`
                          : `Box #${idx + 1} · ${ev.bundleTier} (${entry.size} pcs)`}
                      </strong>
                      <small>
                        {ev.items.map((item) => `${item.quantity}× ${item.product.name}`).join(', ')}
                      </small>
                    </div>
                    <div className="builder-bag-item-right">
                      <div className="bag-qty-inline">
                        <button
                          type="button"
                          onClick={() => updateBagBoxQty(entry.id, -1)}
                          aria-label={`Decrease Box #${idx + 1} quantity`}
                        >
                          <Minus aria-hidden="true" />
                        </button>
                        <span>{entry.quantity}×</span>
                        <button
                          type="button"
                          onClick={() => updateBagBoxQty(entry.id, 1)}
                          aria-label={`Increase Box #${idx + 1} quantity`}
                        >
                          <Plus aria-hidden="true" />
                        </button>
                      </div>
                      <span>{formatPeso(lineTotal)}</span>
                      <button
                        type="button"
                        aria-label={`Remove Box #${idx + 1}`}
                        onClick={() => removeBagBox(entry.id)}
                      >
                        <Trash2 aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )
              })}
              {tubEvaluations.map((tub) => (
                <div className="builder-bag-item" key={tub.id}>
                  <div>
                    <strong>
                      {tub.bite.name} · {tub.bite.countLabel}
                    </strong>
                    <div className="tub-bag-meta">
                      <button
                        type="button"
                        className={tub.christmasTag ? 'tub-tag-pill is-on' : 'tub-tag-pill'}
                        onClick={() => toggleTubChristmasTag(tub.id)}
                      >
                        {tub.christmasTag ? '✓ Christmas tag (+₱2)' : '+ Add Christmas tag (₱2)'}
                      </button>
                    </div>
                  </div>
                  <div className="builder-bag-item-right">
                    <div className="bag-qty-inline">
                      <button
                        type="button"
                        onClick={() => updateTubQty(tub.id, -1)}
                        aria-label={`Decrease ${tub.bite.name} quantity`}
                      >
                        <Minus aria-hidden="true" />
                      </button>
                      <span>{tub.quantity}×</span>
                      <button
                        type="button"
                        onClick={() => updateTubQty(tub.id, 1)}
                        aria-label={`Increase ${tub.bite.name} quantity`}
                      >
                        <Plus aria-hidden="true" />
                      </button>
                    </div>
                    <span>{formatPeso(tub.lineTotal)}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${tub.bite.name}`}
                      onClick={() => removeTubFromOrder(tub.id)}
                    >
                      <Trash2 aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {hasCheckoutItems && (
            <div className="builder-checkout-cta-wrap">
              <button
                type="button"
                className="button button-dark builder-open-checkout-btn"
                onClick={() => setShowCheckout(true)}
              >
                Checkout &amp; pay · {formatPeso(orderSubtotal)}
                <ArrowRight aria-hidden="true" />
              </button>
              <small className="builder-price-note">
                Choose GCash (with QR) or Cash in the checkout pop-up.
              </small>
            </div>
          )}
        </aside>
      </div>

      {hasCheckoutItems && showCheckout && (
        <div
          className="checkout-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Complete your order"
          onClick={() => setShowCheckout(false)}
        >
          <div className="checkout-modal" onClick={(e) => e.stopPropagation()}>
            <div className="checkout-modal-head">
              <div>
                <p className="builder-eyebrow">Soft Bakes Checkout</p>
                <h4>
                  Complete your order ({totalBoxCount} {totalBoxCount === 1 ? 'item' : 'items'})
                </h4>
              </div>
              <div className="checkout-modal-head-right">
                <span className="checkout-total-pill">{formatPeso(orderTotal)}</span>
                <button
                  type="button"
                  className="inspector-close"
                  onClick={() => setShowCheckout(false)}
                  aria-label="Close checkout"
                >
                  <X aria-hidden="true" />
                </button>
              </div>
            </div>

            <form className="checkout-modal-body" onSubmit={handlePlaceOrder}>
              <div className="checkout-modal-left">
                {submitError && (
                  <p className="checkout-error" role="alert">
                    {submitError}
                  </p>
                )}

                <div className="checkout-grid">
                  <label>
                    <span>Full name *</span>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Camille Reyes"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                    />
                  </label>
                  <label>
                    <span>Phone or IG handle *</span>
                    <input
                      type="text"
                      required
                      placeholder="e.g. +63 917... or @handle"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                    />
                  </label>
                </div>

                <label className="checkout-full-field">
                  <span>Preferred date (optional)</span>
                  <input
                    type="date"
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                  />
                </label>

                <div className="location-helper-box">
                  <div className="location-label-row">
                    <span>Your Location / Address * (search, tap the map to pin home, or type below)</span>
                    <button
                      type="button"
                      className="map-toggle-btn"
                      onClick={() => setShowMapPicker((open) => !open)}
                    >
                      <MapPin aria-hidden="true" />
                      {showMapPicker ? 'Hide map' : 'Find on map'}
                    </button>
                  </div>
                  <label className="checkout-full-field">
                    <div className="location-input-wrap">
                      <MapPin aria-hidden="true" />
                      <input
                        type="text"
                        required
                        placeholder="House #, Street, Barangay, San Pablo City (or type Pickup)"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                      />
                    </div>
                  </label>
                  <div className="location-hints-wrap">
                    <small>Quick-fill nearby San Pablo / pickup location:</small>
                    <div className="location-hints-row">
                      {LOCATION_QUICK_HINTS.map((hint) => (
                        <button
                          key={hint}
                          type="button"
                          className={
                            deliveryAddress === hint
                              ? 'location-hint-chip is-selected'
                              : 'location-hint-chip'
                          }
                          onClick={() => {
                            setDeliveryAddress(hint)
                            const coords = QUICK_HINT_COORDS[hint]
                            if (coords) {
                              setPinnedLocation({
                                lat: coords.lat,
                                lng: coords.lng,
                                address: hint,
                                googleMapsUrl: `https://maps.google.com/?q=${coords.lat.toFixed(
                                  5,
                                )},${coords.lng.toFixed(5)}`,
                              })
                            }
                          }}
                        >
                          {hint}
                        </button>
                      ))}
                    </div>
                  </div>
                  {showMapPicker && (
                    <LocationMapPicker
                      value={pinnedLocation}
                      onSelect={(loc) => {
                        setPinnedLocation(loc)
                        if (loc.address) {
                          setDeliveryAddress(loc.address)
                        }
                      }}
                    />
                  )}
                  <small className="location-store-note">
                    Kitchen point: {STORE_ORIGIN.address} · Click your home on the map to attach a Google Maps pin.
                  </small>
                </div>

                <div className="checkout-payment-picker" role="group" aria-label="Payment method">
                  <span className="checkout-field-label">Payment method *</span>
                  <div className="payment-method-toggle">
                    {(['gcash', 'cash'] as const).map((method) => (
                      <button
                        key={method}
                        type="button"
                        className={
                          paymentMethod === method
                            ? 'payment-toggle-btn is-selected'
                            : 'payment-toggle-btn'
                        }
                        aria-pressed={paymentMethod === method}
                        onClick={() => setPaymentMethod(method)}
                      >
                        <strong>{PAYMENT_METHOD_LABELS[method]}</strong>
                        <small>
                          {method === 'gcash' ? 'Scan InstaPay QR' : 'Pay on handoff'}
                        </small>
                      </button>
                    ))}
                  </div>
                </div>

                {paymentMethod === 'gcash' && (
                  <>
                    <label className="checkout-full-field">
                      <span>GCash reference # (optional)</span>
                      <input
                        type="text"
                        placeholder="e.g. 1029 3847 5612"
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                      />
                    </label>

                    <div className="receipt-upload-field">
                      <span className="checkout-field-label">
                        Upload GCash receipt screenshot (optional)
                      </span>
                      {paymentReceiptUrl ? (
                        <div className="receipt-uploaded-preview">
                          <img
                            src={receiptPreviewUrl || paymentReceiptUrl}
                            alt="Uploaded GCash payment receipt"
                          />
                          <div className="receipt-uploaded-meta">
                            <strong>Receipt attached</strong>
                            <small>{receiptFileName || 'GCash receipt image'}</small>
                            <button
                              type="button"
                              className="receipt-remove-btn"
                              onClick={clearReceipt}
                            >
                              <Trash2 aria-hidden="true" /> Remove
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label className="receipt-dropzone">
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            disabled={uploadingReceipt}
                            onChange={(e) => void handleReceiptUpload(e)}
                          />
                          <ImagePlus aria-hidden="true" />
                          <span>
                            {uploadingReceipt
                              ? 'Uploading receipt...'
                              : 'Choose receipt screenshot (JPG, PNG, WEBP)'}
                          </span>
                        </label>
                      )}
                    </div>
                  </>
                )}

                <label className="checkout-full-field">
                  <span>Gift note or baking instructions</span>
                  <textarea
                    rows={2}
                    placeholder="Optional message card or request"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </label>

                <div className="checkout-actions">
                  <button
                    className="button button-dark checkout-submit-btn"
                    type="submit"
                    disabled={submitting || uploadingReceipt}
                  >
                    {submitting
                      ? 'Submitting order...'
                      : `Place order · ${formatPeso(orderTotal)}`}
                    <Check aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="checkout-modal-right">
                <div className="checkout-order-summary-card">
                  <h5>Order Summary</h5>
                  <ul>
                    {bagEvaluations.map((entry, idx) => (
                      <li key={entry.id}>
                        <div>
                          <strong>
                            {entry.quantity > 1 ? `${entry.quantity}× ` : ''}
                            {entry.size === 1
                              ? `Solo Cookie #${idx + 1}`
                              : `Box #${idx + 1} · ${entry.eval.bundleTier} (${entry.size} pcs)`}
                          </strong>
                          <span>
                            {entry.eval.items
                              .map((item) => `${item.quantity}× ${item.product.name}`)
                              .join(', ')}
                          </span>
                        </div>
                        <strong>
                          {formatPeso(
                            (entry.eval.bundlePrice ?? entry.eval.menuTotal) * entry.quantity,
                          )}
                        </strong>
                      </li>
                    ))}
                    {tubEvaluations.map((tub) => (
                      <li key={tub.id}>
                        <div>
                          <strong>
                            {tub.quantity > 1 ? `${tub.quantity}× ` : ''}
                            {tub.bite.name} Tub ({tub.bite.countLabel})
                          </strong>
                          <span>
                            {tub.christmasTag
                              ? `Includes Christmas gift tag (+₱ ${CHRISTMAS_TAG_PRICE}.00/tub)`
                              : 'Standard tub'}
                          </span>
                        </div>
                        <strong>{formatPeso(tub.lineTotal)}</strong>
                      </li>
                    ))}
                  </ul>
                  <div className="checkout-summary-fees">
                    <div>
                      <span>Location</span>
                      <span>{deliveryAddress.trim() || 'Add your location'}</span>
                    </div>
                  </div>
                  <div className="checkout-summary-total">
                    <span>Total</span>
                    <strong>{formatPeso(orderTotal)}</strong>
                  </div>
                </div>

                <div className="payment-guide-box">
                  <div className="payment-guide-top">
                    <strong>{paymentGuide.title}</strong>
                    <span>{paymentGuide.accountName}</span>
                  </div>
                  <small>{paymentGuide.note}</small>
                  {paymentMethod === 'gcash' && (
                    <div className="gcash-qr-showcase">
                      <button
                        type="button"
                        className="gcash-qr-large-thumb"
                        onClick={() => setQrModalOpen(true)}
                        aria-label="Enlarge GCash QR code"
                      >
                        <img src="/gcash-qr.jpg" alt="Soft Bakes GCash InstaPay QR code" />
                      </button>
                      <div className="gcash-qr-details">
                        <strong>{paymentGuide.accountName}</strong>
                        <small>Mobile No.: {paymentGuide.accountNumber}</small>
                        <small>Amount to send: {formatPeso(orderTotal)}</small>
                        <div className="gcash-qr-actions">
                          <button
                            type="button"
                            className="copy-number-btn"
                            onClick={() => setQrModalOpen(true)}
                          >
                            <Maximize2 aria-hidden="true" /> Enlarge QR
                          </button>
                          <a
                            href="/gcash-qr.jpg"
                            download="soft-bakes-gcash-qr.jpg"
                            className="copy-number-btn"
                          >
                            <Download aria-hidden="true" /> Save QR
                          </a>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {qrModalOpen && (
        <div
          className="qr-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="GCash QR code"
          onClick={() => setQrModalOpen(false)}
        >
          <div className="qr-modal" onClick={(e) => e.stopPropagation()}>
            <div className="qr-modal-head">
              <div>
                <strong>Pay via GCash / InstaPay</strong>
                <small>PE**R SI***N C. · 0991 337 ••••</small>
              </div>
              <button
                type="button"
                className="inspector-close"
                onClick={() => setQrModalOpen(false)}
                aria-label="Close GCash QR modal"
              >
                <X aria-hidden="true" />
              </button>
            </div>
            <img
              className="qr-modal-img"
              src="/gcash-qr.jpg"
              alt="GCash InstaPay QR code for PE**R SI***N C."
            />
            <div className="qr-modal-foot">
              <a
                href="/gcash-qr.jpg"
                download="soft-bakes-gcash-qr.jpg"
                className="button button-dark"
              >
                <Download aria-hidden="true" /> Download QR image
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
