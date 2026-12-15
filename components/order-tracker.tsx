'use client'

import { useState } from 'react'
import { CheckCircle2, Search } from 'lucide-react'
import {
  type Order,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  formatBoxLabel,
  formatPeso,
  splitAddressAndMapUrl,
} from '@/lib/bakery'

type TrackedOrder = Pick<
  Order,
  | 'id'
  | 'createdAt'
  | 'customerName'
  | 'fulfillmentType'
  | 'deliveryAddress'
  | 'deliveryDate'
  | 'boxes'
  | 'subtotal'
  | 'deliveryFee'
  | 'totalAmount'
  | 'paymentMethod'
  | 'paymentStatus'
  | 'amountPaid'
  | 'orderStatus'
>

const PROGRESS_STEPS: Array<{ key: Order['orderStatus']; label: string }> = [
  { key: 'new', label: 'Received' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'baking', label: 'Baking' },
  { key: 'ready', label: 'Ready' },
  { key: 'completed', label: 'Completed' },
]

export function OrderTracker() {
  const [orderId, setOrderId] = useState('')
  const [contact, setContact] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tracked, setTracked] = useState<TrackedOrder | null>(null)

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({
        id: orderId.trim(),
        contact: contact.trim(),
      })
      const response = await fetch(`/api/orders/track?${params.toString()}`, {
        cache: 'no-store',
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || 'Order not found.')
      }
      setTracked(data.order as TrackedOrder)
    } catch (err) {
      setTracked(null)
      setError(err instanceof Error ? err.message : 'Unable to find order.')
    } finally {
      setLoading(false)
    }
  }

  const activeStepIndex = tracked
    ? PROGRESS_STEPS.findIndex((s) => s.key === tracked.orderStatus)
    : -1

  return (
    <div className="order-tracker-card" id="track-order">
      <div className="order-tracker-head">
        <h4>Track your order</h4>
        <p>Already ordered? Enter your Order ID and phone or IG handle to check baking &amp; payment status.</p>
      </div>

      <form className="order-tracker-form" onSubmit={handleLookup}>
        <input
          type="text"
          required
          placeholder="Order ID (e.g. SB-1002)"
          value={orderId}
          onChange={(e) => setOrderId(e.target.value)}
          aria-label="Order ID"
        />
        <input
          type="text"
          required
          placeholder="Phone or @handle"
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          aria-label="Phone or Instagram handle"
        />
        <button type="submit" className="button button-light tracker-submit" disabled={loading}>
          <Search aria-hidden="true" />
          {loading ? 'Checking...' : 'Check status'}
        </button>
      </form>

      {error && (
        <p className="tracker-error" role="alert">
          {error}
        </p>
      )}

      {tracked && (
        <div className="tracker-result" role="status" aria-live="polite">
          <div className="tracker-result-top">
            <div>
              <strong>
                {tracked.id} · {tracked.customerName}
              </strong>
              {tracked.deliveryDate && <span>Batch date: {tracked.deliveryDate}</span>}
              {tracked.deliveryAddress &&
                (() => {
                  const parsed = splitAddressAndMapUrl(tracked.deliveryAddress)
                  return (
                    <span>
                      Location: {parsed.addressText}
                      {parsed.mapUrl && (
                        <>
                          {' '}
                          ·{' '}
                          <a href={parsed.mapUrl} target="_blank" rel="noreferrer">
                            Google Maps Pin ↗
                          </a>
                        </>
                      )}
                    </span>
                  )
                })()}
            </div>
            <div className="tracker-badges">
              <span className={`status-pill payment-${tracked.paymentStatus}`}>
                {PAYMENT_STATUS_LABELS[tracked.paymentStatus]}
              </span>
              <span className={`status-pill order-${tracked.orderStatus}`}>
                {ORDER_STATUS_LABELS[tracked.orderStatus]}
              </span>
            </div>
          </div>

          {tracked.orderStatus !== 'cancelled' && (
            <div className="tracker-progress" aria-label="Order progress">
              {PROGRESS_STEPS.map((step, idx) => {
                const isDone = activeStepIndex >= idx
                return (
                  <div
                    key={step.key}
                    className={isDone ? 'tracker-step is-done' : 'tracker-step'}
                  >
                    <span className="tracker-step-dot">
                      {isDone && <CheckCircle2 aria-hidden="true" />}
                    </span>
                    <small>{step.label}</small>
                  </div>
                )
              })}
            </div>
          )}

          <div className="tracker-boxes">
            {tracked.boxes.map((box) => (
              <div key={box.id} className="tracker-box-line">
                <strong>
                  {formatBoxLabel(box)} ({formatPeso(box.bundlePrice)})
                </strong>
                <span>{box.cookies.map((c) => `${c.quantity}× ${c.name}`).join(', ')}</span>
              </div>
            ))}
            <div className="tracker-total">
              <span>
                Total ({PAYMENT_METHOD_LABELS[tracked.paymentMethod]}):{' '}
                <strong>{formatPeso(tracked.totalAmount)}</strong>
              </span>
              {tracked.amountPaid > 0 && (
                <span>Paid: {formatPeso(tracked.amountPaid)}</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
