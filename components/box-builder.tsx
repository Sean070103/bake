'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  Copy,
  Download,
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
import {
  type BoxSize,
  type BundleTier,
  type CookieProduct,
  type DeliveryZoneId,
  type Order,
  type PaymentMethod,
  BUNDLE_PRICING,
  DELIVERY_ZONES,
  PAYMENT_INSTRUCTIONS,
  PAYMENT_METHOD_LABELS,
  STORE_ORIGIN,
  evaluateBox,
  formatPeso,
  getDeliveryZone,
  getPresetSlots,
} from '@/lib/bakery'

type BagBox = {
  id: string
  size: BoxSize
  selectedNames: string[]
  quantity: number
}

type BoxBuilderProps = {
  products: CookieProduct[]
  presetRequest?: {
    tier: BundleTier
    size: BoxSize
    nonce: number
  } | null
  addCookieRequest?: {
    name: string
    nonce: number
  } | null
}

export function BoxBuilder({ products, presetRequest, addCookieRequest }: BoxBuilderProps) {
  const [boxSize, setBoxSize] = useState<BoxSize>(4)
  const [selectedNames, setSelectedNames] = useState<string[]>([])
  const [isPacked, setIsPacked] = useState(false)
  const [currentBoxQty, setCurrentBoxQty] = useState(1)
  const [bag, setBag] = useState<BagBox[]>([])
  const [showCheckout, setShowCheckout] = useState(false)

  // Checkout form state
  const [customerName, setCustomerName] = useState('')
  const [contact, setContact] = useState('')
  const [deliveryDate, setDeliveryDate] = useState('')
  const [deliveryMode, setDeliveryMode] = useState<'pickup' | 'delivery'>('pickup')
  const [deliveryZone, setDeliveryZone] = useState<DeliveryZoneId>('pickup')
  const [distanceKm, setDistanceKm] = useState<number | null>(null)
  const [estimatedFee, setEstimatedFee] = useState<number | null>(null)
  const [matchedLocation, setMatchedLocation] = useState<string | null>(null)
  const [estimatingDelivery, setEstimatingDelivery] = useState(false)
  const [estimateNote, setEstimateNote] = useState<string | null>(null)
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('gcash')
  const [paymentReference, setPaymentReference] = useState('')
  const [paymentReceiptUrl, setPaymentReceiptUrl] = useState('')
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

  function applyPreset(tier: BundleTier) {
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

  const orderBoxesForCheckout: BagBox[] = [
    ...bag,
    ...(evaluation.isComplete && isPacked
      ? [{ id: 'current-box', size: boxSize, selectedNames, quantity: currentBoxQty }]
      : []),
  ]

  const totalBoxCount = orderBoxesForCheckout.reduce((sum, item) => sum + item.quantity, 0)

  const bagEvaluations = orderBoxesForCheckout.map((b) => ({
    ...b,
    eval: evaluateBox(b.size, b.selectedNames),
  }))

  const orderSubtotal = bagEvaluations.reduce(
    (sum, item) => sum + (item.eval.bundlePrice ?? item.eval.menuTotal) * item.quantity,
    0,
  )
  const activeDeliveryZone = getDeliveryZone(deliveryZone)
  const activeDeliveryFee =
    deliveryMode === 'pickup'
      ? 0
      : estimatedFee !== null
        ? estimatedFee
        : activeDeliveryZone.fee
  const orderTotal = orderSubtotal + activeDeliveryFee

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
    setPaymentReceiptUrl('')
    setReceiptFileName('')
  }

  const estimateDistanceFromAddress = async (rawAddress: string) => {
    const trimmed = rawAddress.trim()
    if (trimmed.length < 3) {
      setEstimateNote(null)
      setMatchedLocation(null)
      setDistanceKm(null)
      setEstimatedFee(null)
      return
    }
    setEstimatingDelivery(true)
    setEstimateNote(null)
    try {
      const response = await fetch('/api/delivery/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address: trimmed }),
      })
      const data = await response.json()
      if (data.found) {
        setDistanceKm(data.distanceKm as number)
        setDeliveryZone(data.zoneId as DeliveryZoneId)
        setEstimatedFee(data.fee as number)
        setMatchedLocation(data.matchedLocation as string)
        setEstimateNote(null)
      } else {
        setDistanceKm(null)
        setEstimatedFee(null)
        setMatchedLocation(null)
        setEstimateNote(
          data.message || 'Could not auto-detect address — pick a distance bracket below.',
        )
      }
    } catch {
      setEstimateNote('Auto-calculation unavailable — pick your distance bracket below.')
    } finally {
      setEstimatingDelivery(false)
    }
  }

  useEffect(() => {
    if (!showCheckout || deliveryMode !== 'delivery') return
    const trimmed = deliveryAddress.trim()
    if (trimmed.length < 4) return
    const timer = setTimeout(() => {
      void estimateDistanceFromAddress(trimmed)
    }, 600)
    return () => clearTimeout(timer)
  }, [deliveryAddress, deliveryMode, showCheckout])

  function selectDeliveryMode(mode: 'pickup' | 'delivery') {
    setDeliveryMode(mode)
    if (mode === 'pickup') {
      setDeliveryZone('pickup')
      setDistanceKm(null)
      setEstimatedFee(null)
      setMatchedLocation(null)
      setEstimateNote(null)
    } else if (deliveryZone === 'pickup') {
      setDeliveryZone('within_3km')
    }
  }

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault()
    if (orderBoxesForCheckout.length === 0) {
      setSubmitError('Please pack at least one complete box before placing an order.')
      return
    }
    setSubmitting(true)
    setSubmitError(null)
    try {
      const expandedBoxes = orderBoxesForCheckout.flatMap((b) =>
        Array.from({ length: b.quantity }, () => ({
          size: b.size,
          selectedNames: b.selectedNames,
        })),
      )

      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          contact,
          deliveryDate,
          deliveryZone: deliveryMode === 'pickup' ? 'pickup' : deliveryZone,
          distanceKm: deliveryMode === 'delivery' ? distanceKm : null,
          deliveryFee: activeDeliveryFee,
          deliveryAddress: deliveryMode === 'delivery' ? deliveryAddress : '',
          notes,
          paymentMethod,
          paymentReference,
          paymentReceiptUrl: paymentMethod === 'gcash' ? paymentReceiptUrl : '',
          boxes: expandedBoxes,
        }),
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || 'Could not submit order.')
      }
      setConfirmedOrder(data.order as Order)
      setBag([])
      setSelectedNames([])
      setCurrentBoxQty(1)
      setIsPacked(false)
      setShowCheckout(false)
      setDeliveryMode('pickup')
      setDeliveryZone('pickup')
      setDistanceKm(null)
      setEstimatedFee(null)
      setMatchedLocation(null)
      setEstimateNote(null)
      setDeliveryAddress('')
      setPaymentReference('')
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
          {bag.length > 0 && (
            <span className="builder-bag-pill">
              <ShoppingBag aria-hidden="true" />
              {bag.reduce((sum, b) => sum + b.quantity, 0)}{' '}
              {bag.reduce((sum, b) => sum + b.quantity, 0) === 1 ? 'box' : 'boxes'} in order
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
              <span className="conf-label">Boxes ({confirmedOrder.boxes.length})</span>
              <ul>
                {confirmedOrder.boxes.map((box) => (
                  <li key={box.id}>
                    <strong>
                      Box of {box.size} · {box.bundleName} ({formatPeso(box.bundlePrice)})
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
                {confirmedOrder.deliveryFee > 0
                  ? ` (incl. ${formatPeso(confirmedOrder.deliveryFee)} delivery)`
                  : ''}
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
              {confirmedOrder.deliveryAddress && (
                <p>
                  <strong>Delivery to:</strong> {confirmedOrder.deliveryAddress}
                </p>
              )}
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
            <legend>1. Choose your box size</legend>
            <div className="box-size-options">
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

          <div className="builder-flavors" role="group" aria-label="Choose cookie flavors">
            <div className="builder-flavors-heading">
              <h4>2. Pick your cookies (repeat flavors allowed)</h4>
              <span>
                {remainingSlots === 0
                  ? 'Box full — remove one or pack your box'
                  : `${remainingSlots} ${remainingSlots === 1 ? 'slot' : 'slots'} left`}
              </span>
            </div>
            <div className="builder-cookie-grid">
              {products.map((product) => {
                const qty = countByName.get(product.name) ?? 0
                const isSelected = qty > 0
                const isBoxFull = evaluation.filledCount >= boxSize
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
                      <img src={product.image} alt="" loading="lazy" />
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
              {isPacked ? 'Packed with love' : 'Pack my box'}
              {isPacked ? <PackageCheck aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
            </button>
            {evaluation.isComplete && (
              <button
                className="button builder-secondary-btn"
                type="button"
                onClick={addCurrentBoxToBagAndReset}
              >
                <Plus aria-hidden="true" /> Add box &amp; build another
              </button>
            )}
          </div>
        </div>

        <aside className="builder-preview" aria-label="Your custom cookie box">
          <div className={`builder-box ${isPacked ? 'is-packed' : ''}`}>
            <div className={`builder-tray ${boxSize === 6 ? 'is-large' : ''}`}>
              {Array.from({ length: boxSize }, (_, index) => {
                const name = selectedNames[index]
                const product = name ? products.find((item) => item.name === name) : undefined
                return (
                  <div
                    className={product ? 'builder-box-slot has-cookie' : 'builder-box-slot'}
                    key={index}
                  >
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
                        <img src={product.image} alt={isPacked ? product.name : ''} />
                        <span>{product.name}</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="builder-empty-slot"
                        aria-hidden="true"
                        tabIndex={-1}
                      >
                        +
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            <span className="builder-box-label">SOFT BAKES · MADE FOR YOU</span>
            {isPacked && <span className="builder-packed-stamp" aria-hidden="true">Packed</span>}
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

          {bag.length > 0 && (
            <div className="builder-bag-list">
              <div className="builder-bag-heading">
                <strong>Added boxes ({bag.reduce((s, b) => s + b.quantity, 0)})</strong>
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
                        Box #{idx + 1} · {ev.bundleTier} ({entry.size} pcs)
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
            </div>
          )}

          {orderBoxesForCheckout.length > 0 && (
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

      {orderBoxesForCheckout.length > 0 && showCheckout && (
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
                  Complete your order ({totalBoxCount} {totalBoxCount === 1 ? 'box' : 'boxes'})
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

                <div className="checkout-payment-picker" role="group" aria-label="Pickup or delivery">
                  <span className="checkout-field-label">
                    Receive order (from {STORE_ORIGIN.shortLabel})
                  </span>
                  <div className="payment-method-toggle">
                    <button
                      type="button"
                      className={
                        deliveryMode === 'pickup'
                          ? 'payment-toggle-btn is-selected'
                          : 'payment-toggle-btn'
                      }
                      aria-pressed={deliveryMode === 'pickup'}
                      onClick={() => selectDeliveryMode('pickup')}
                    >
                      <strong>Pickup</strong>
                      <small>Kingsrow Subd. · Free</small>
                    </button>
                    <button
                      type="button"
                      className={
                        deliveryMode === 'delivery'
                          ? 'payment-toggle-btn is-selected'
                          : 'payment-toggle-btn'
                      }
                      aria-pressed={deliveryMode === 'delivery'}
                      onClick={() => selectDeliveryMode('delivery')}
                    >
                      <strong>Delivery</strong>
                      <small>Auto-calculated by distance</small>
                    </button>
                  </div>
                </div>

                {deliveryMode === 'delivery' && (
                  <div className="delivery-calc-box">
                    <label className="checkout-full-field">
                      <span>Delivery address * (auto-calculates distance from store)</span>
                      <div className="address-calc-row">
                        <input
                          type="text"
                          required
                          placeholder="e.g. Brgy. San Rafael, San Pablo City, Laguna"
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                        />
                        <button
                          type="button"
                          className="calc-distance-btn"
                          disabled={estimatingDelivery || deliveryAddress.trim().length < 3}
                          onClick={() => void estimateDistanceFromAddress(deliveryAddress)}
                        >
                          <MapPin aria-hidden="true" />
                          {estimatingDelivery ? 'Checking...' : 'Calculate'}
                        </button>
                      </div>
                    </label>

                    {distanceKm !== null && matchedLocation && (
                      <div className="distance-result-pill">
                        <MapPin aria-hidden="true" />
                        <span>
                          <strong>~{distanceKm} km</strong> from Kingsrow Subd. ({matchedLocation})
                          · Fee: <strong>{formatPeso(activeDeliveryFee)}</strong>
                        </span>
                      </div>
                    )}

                    {estimateNote && <small className="distance-note">{estimateNote}</small>}

                    <div className="delivery-zone-grid">
                      {DELIVERY_ZONES.filter((z) => z.id !== 'pickup').map((zone) => (
                        <button
                          key={zone.id}
                          type="button"
                          className={
                            deliveryZone === zone.id
                              ? 'delivery-zone-btn is-selected'
                              : 'delivery-zone-btn'
                          }
                          aria-pressed={deliveryZone === zone.id}
                          onClick={() => {
                            setDeliveryZone(zone.id)
                            setEstimatedFee(zone.fee)
                            setDistanceKm(null)
                            setMatchedLocation(null)
                            setEstimateNote(null)
                          }}
                        >
                          <strong>{zone.label}</strong>
                          <span>{formatPeso(zone.fee)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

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
                          <img src={paymentReceiptUrl} alt="Uploaded GCash payment receipt" />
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
                            {entry.quantity > 1 ? `${entry.quantity}× ` : ''}Box #{idx + 1} ·{' '}
                            {entry.eval.bundleTier} ({entry.size} pcs)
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
                  </ul>
                  <div className="checkout-summary-fees">
                    <div>
                      <span>Boxes subtotal</span>
                      <span>{formatPeso(orderSubtotal)}</span>
                    </div>
                    <div>
                      <span>
                        {deliveryMode === 'pickup'
                          ? 'Pickup (Kingsrow Subd.)'
                          : distanceKm !== null
                            ? `Delivery (~${distanceKm} km)`
                            : `Delivery (${activeDeliveryZone.rangeLabel})`}
                      </span>
                      <span>
                        {activeDeliveryFee === 0 ? 'Free' : formatPeso(activeDeliveryFee)}
                      </span>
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
