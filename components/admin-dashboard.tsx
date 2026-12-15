'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  ChefHat,
  Clock,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Minus,
  Package,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react'
import {
  type BoxSize,
  type Order,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
  NEXT_ORDER_STATUS,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PRODUCTS,
  evaluateBox,
  formatBoxLabel,
  formatPeso,
  getPresetSlots,
  splitAddressAndMapUrl,
} from '@/lib/bakery'
import type { DashboardMetrics } from '@/lib/orders-store'

type TabId = 'orders' | 'payments' | 'bake-queue'

function formatShortDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function escapeCsv(value: string | number): string {
  const str = String(value)
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function AdminDashboard() {
  const [orders, setOrders] = useState<Order[]>([])
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [authRequired, setAuthRequired] = useState(true)
  const [credentialsConfigured, setCredentialsConfigured] = useState(true)
  const [loginUsername, setLoginUsername] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [passcodeError, setPasscodeError] = useState<string | null>(null)
  const [unlocking, setUnlocking] = useState(false)

  const [activeTab, setActiveTab] = useState<TabId>('orders')
  const [searchQuery, setSearchQuery] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all')
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<'all' | PaymentStatus>('all')

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)
  const [receiptModalOrderId, setReceiptModalOrderId] = useState<string | null>(null)

  const [editOrderStatus, setEditOrderStatus] = useState<OrderStatus>('new')
  const [editPaymentStatus, setEditPaymentStatus] = useState<PaymentStatus>('unpaid')
  const [editPaymentMethod, setEditPaymentMethod] = useState<PaymentMethod>('gcash')
  const [editAmountPaid, setEditAmountPaid] = useState<string>('0')
  const [editPaymentReference, setEditPaymentReference] = useState<string>('')
  const [editDeliveryAddress, setEditDeliveryAddress] = useState<string>('')
  const [editDeliveryDate, setEditDeliveryDate] = useState<string>('')
  const [editNotes, setEditNotes] = useState<string>('')
  const [savingId, setSavingId] = useState<string | null>(null)
  const [drawerError, setDrawerError] = useState<string | null>(null)
  const [saveBanner, setSaveBanner] = useState<string | null>(null)

  const [showNewOrderModal, setShowNewOrderModal] = useState(false)
  const [newCustomerName, setNewCustomerName] = useState('')
  const [newContact, setNewContact] = useState('')
  const [newDeliveryDate, setNewDeliveryDate] = useState('')
  const [newDeliveryAddress, setNewDeliveryAddress] = useState('')
  const [newPaymentMethod, setNewPaymentMethod] = useState<PaymentMethod>('gcash')
  const [newPaymentStatus, setNewPaymentStatus] = useState<PaymentStatus>('unpaid')
  const [newPaymentRef, setNewPaymentRef] = useState('')
  const [newNotes, setNewNotes] = useState('')
  const [newBoxSize, setNewBoxSize] = useState<BoxSize>(4)
  const [newBoxQty, setNewBoxQty] = useState(1)
  const [newBoxSlots, setNewBoxSlots] = useState<string[]>(() =>
    getPresetSlots('Soft Bakes Bundle', 4),
  )
  const [creatingOrder, setCreatingOrder] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const sessionRes = await fetch('/api/admin/session', { cache: 'no-store' })
      if (sessionRes.ok) {
        const s = (await sessionRes.json()) as {
          authorized?: boolean
          configured?: boolean
        }
        setCredentialsConfigured(s.configured !== false)
        if (!s.authorized) {
          setAuthRequired(true)
          setOrders([])
          setMetrics(null)
          return
        }
      } else {
        setAuthRequired(true)
        return
      }

      const response = await fetch('/api/orders', { cache: 'no-store' })
      const data = await response.json()
      if (response.status === 401) {
        setAuthRequired(true)
        setOrders([])
        setMetrics(null)
        return
      }
      if (!response.ok) {
        throw new Error(data.error || 'Failed to load orders')
      }
      setAuthRequired(false)
      setOrders(data.orders as Order[])
      setMetrics(data.metrics as DashboardMetrics)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch orders')
    } finally {
      setAuthChecked(true)
      setLoading(false)
    }
  }, [])

  async function handleUnlockAdmin(e: React.FormEvent) {
    e.preventDefault()
    setUnlocking(true)
    setPasscodeError(null)
    try {
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername.trim(),
          password: loginPassword,
        }),
      })
      const data = (await res.json()) as { error?: string }
      if (!res.ok) {
        throw new Error(data.error || 'Invalid username or password.')
      }
      setLoginPassword('')
      setAuthRequired(false)
      await loadOrders()
    } catch (err) {
      setPasscodeError(err instanceof Error ? err.message : 'Sign-in failed.')
    } finally {
      setUnlocking(false)
    }
  }

  async function handleLockAdmin() {
    await fetch('/api/admin/session', { method: 'DELETE' })
    setAuthRequired(true)
    setOrders([])
    setMetrics(null)
    setSelectedOrderId(null)
    setReceiptModalOrderId(null)
  }

  useEffect(() => {
    void loadOrders()
  }, [loadOrders])

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  )

  const receiptModalOrder = useMemo(
    () => orders.find((o) => o.id === receiptModalOrderId) ?? null,
    [orders, receiptModalOrderId],
  )

  useEffect(() => {
    if (!selectedOrder) return
    setDrawerError(null)
    setEditOrderStatus(selectedOrder.orderStatus)
    setEditPaymentStatus(selectedOrder.paymentStatus)
    setEditPaymentMethod(selectedOrder.paymentMethod)
    setEditAmountPaid(String(selectedOrder.amountPaid))
    setEditPaymentReference(selectedOrder.paymentReference)
    setEditDeliveryAddress(selectedOrder.deliveryAddress)
    setEditDeliveryDate(selectedOrder.deliveryDate)
    setEditNotes(selectedOrder.notes)
  }, [selectedOrder])

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return orders.filter((order) => {
      if (orderStatusFilter !== 'all' && order.orderStatus !== orderStatusFilter) return false
      if (paymentStatusFilter !== 'all' && order.paymentStatus !== paymentStatusFilter) return false
      if (!q) return true
      const haystack = [
        order.id,
        order.customerName,
        order.contact,
        order.paymentReference,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [orders, searchQuery, orderStatusFilter, paymentStatusFilter])

  async function patchOrder(id: string, payload: Record<string, unknown>): Promise<boolean> {
    setSavingId(id)
    setError(null)
    setDrawerError(null)
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || 'Failed to update order')
      }
      await loadOrders()
      return true
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Update failed'
      setError(msg)
      setDrawerError(msg)
      return false
    } finally {
      setSavingId(null)
    }
  }

  async function handleSaveInspector(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedOrder) return
    const ok = await patchOrder(selectedOrder.id, {
      orderStatus: editOrderStatus,
      paymentStatus: editPaymentStatus,
      paymentMethod: editPaymentMethod,
      amountPaid: Number(editAmountPaid) || 0,
      paymentReference: editPaymentReference,
      deliveryAddress: editDeliveryAddress,
      deliveryDate: editDeliveryDate,
      notes: editNotes,
    })
    if (ok) {
      setSaveBanner(`Order ${selectedOrder.id} saved.`)
      setSelectedOrderId(null)
      window.setTimeout(() => {
        setSaveBanner((prev) => (prev === `Order ${selectedOrder.id} saved.` ? null : prev))
      }, 3200)
    }
  }

  async function handleQuickMarkPaid(order: Order) {
    await patchOrder(order.id, {
      paymentStatus: 'paid',
      amountPaid: order.totalAmount,
      orderStatus: order.orderStatus === 'new' ? 'confirmed' : order.orderStatus,
    })
  }

  async function handleAdvanceStatus(order: Order) {
    const nextStatus = NEXT_ORDER_STATUS[order.orderStatus]
    if (!nextStatus) return
    await patchOrder(order.id, { orderStatus: nextStatus })
  }

  async function handleDeleteOrder(id: string) {
    if (!window.confirm(`Delete order ${id}? This cannot be undone.`)) return
    setSavingId(id)
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Delete failed')
      }
      if (selectedOrderId === id) setSelectedOrderId(null)
      if (receiptModalOrderId === id) setReceiptModalOrderId(null)
      await loadOrders()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed')
    } finally {
      setSavingId(null)
    }
  }

  function exportFilteredCsv() {
    const headers = [
      'Order ID',
      'Created At',
      'Customer',
      'Contact',
      'Preferred Date',
      'Location / Address',
      'Boxes',
      'Total Amount',
      'Amount Paid',
      'Payment Method',
      'Payment Status',
      'Payment Reference',
      'Order Status',
      'Notes',
    ]

    const rows = filteredOrders.map((order) => [
      order.id,
      order.createdAt,
      order.customerName,
      order.contact,
      order.deliveryDate,
      order.deliveryAddress,
      order.boxes.map((b) => `Box of ${b.size} (${b.bundleName})`).join(' | '),
      order.totalAmount,
      order.amountPaid,
      PAYMENT_METHOD_LABELS[order.paymentMethod],
      PAYMENT_STATUS_LABELS[order.paymentStatus],
      order.paymentReference,
      ORDER_STATUS_LABELS[order.orderStatus],
      order.notes,
    ])

    const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `soft-bakes-orders-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const newBoxEval = evaluateBox(newBoxSize, newBoxSlots)

  function handleNewBoxSizeChange(size: BoxSize) {
    setNewBoxSize(size)
    setNewBoxSlots((prev) => prev.slice(0, size))
  }

  function addCookieToManualBox(name: string) {
    if (newBoxSlots.length >= newBoxSize) return
    setNewBoxSlots((prev) => [...prev, name])
  }

  function removeCookieFromManualBox(name: string) {
    setNewBoxSlots((prev) => {
      const idx = prev.lastIndexOf(name)
      if (idx === -1) return prev
      return [...prev.slice(0, idx), ...prev.slice(idx + 1)]
    })
  }

  async function handleCreateManualOrder(e: React.FormEvent) {
    e.preventDefault()
    if (!newBoxEval.isComplete) {
      setCreateError(`Please select ${newBoxSize} cookies for the box.`)
      return
    }
    setCreatingOrder(true)
    setCreateError(null)
    try {
      const boxesPayload = Array.from({ length: newBoxQty }, () => ({
        size: newBoxSize,
        selectedNames: newBoxSlots,
      }))

      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: newCustomerName,
          contact: newContact,
          deliveryDate: newDeliveryDate,
          deliveryFee: 0,
          deliveryAddress: newDeliveryAddress,
          paymentMethod: newPaymentMethod,
          paymentStatus: newPaymentStatus,
          paymentReference: newPaymentRef,
          notes: newNotes,
          boxes: boxesPayload,
        }),
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || 'Failed to create order')
      }
      setShowNewOrderModal(false)
      setNewCustomerName('')
      setNewContact('')
      setNewDeliveryDate('')
      setNewDeliveryAddress('')
      setNewPaymentRef('')
      setNewNotes('')
      setNewBoxSlots(getPresetSlots('Soft Bakes Bundle', 4))
      setNewBoxSize(4)
      setNewBoxQty(1)
      await loadOrders()
      setSelectedOrderId((data.order as Order).id)
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Could not create order')
    } finally {
      setCreatingOrder(false)
    }
  }

  const outstandingQueue = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.orderStatus !== 'cancelled' &&
          (o.paymentStatus === 'pending_verification' || o.paymentStatus === 'unpaid'),
      ),
    [orders],
  )

  if (!authChecked) {
    return (
      <div className="sb-admin sb-admin-auth-wrap">
        <div className="sb-card sb-admin-auth-card">
          <div className="sb-admin-auth-icon">
            <Lock aria-hidden="true" />
          </div>
          <span className="sb-eyebrow">Soft Bakes Kitchen · Confidential</span>
          <h2>Verifying Session...</h2>
          <p className="sb-sub">Securing customer orders and payment records.</p>
        </div>
      </div>
    )
  }

  if (authRequired) {
    return (
      <div className="sb-admin sb-admin-auth-wrap">
        <div className="sb-auth-shell">
          <aside className="sb-auth-aside">
            <div>
              <div className="sb-auth-brand-badge">
                <span>Soft Bakes</span>
                <small>BY SIESTINE</small>
              </div>
              <h1>
                Welcome back<br />to the <em>kitchen.</em>
              </h1>
            </div>

            <div className="sb-auth-aside-photo">
              <img src="/bakes/The Classic Crumble.jpg" alt="Soft Bakes cookie tray" />
              <span>SMALL-BATCH PORTAL · SAN PABLO CITY</span>
            </div>
          </aside>

          <section className="sb-auth-main" aria-label="Admin sign in">
            <div className="sb-auth-lock-row">
              <span className="sb-admin-auth-icon">
                <Lock aria-hidden="true" />
              </span>
              <span className="sb-eyebrow">Confidential · Admin Access</span>
            </div>

            <h2>Admin Sign In</h2>
            <p className="sb-sub">
              Enter your kitchen credentials to unlock order records and payment receipts.
            </p>

            {!credentialsConfigured && (
              <div className="sb-setup-hint" role="note">
                <strong>Setup required:</strong> Add <code>ADMIN_USERNAME</code> and{' '}
                <code>ADMIN_PASSWORD</code> to your <code>.env.local</code> or Vercel Environment
                Variables to activate login credentials.
              </div>
            )}

            {passcodeError && (
              <p className="sb-alert" role="alert">
                {passcodeError}
              </p>
            )}

            <form className="sb-form sb-auth-form" onSubmit={handleUnlockAdmin}>
              <label className="sb-field-full">
                <span>Admin Email / ID</span>
                <input
                  type="text"
                  required
                  autoFocus
                  autoComplete="username"
                  placeholder="Enter admin email or ID"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                />
              </label>

              <label className="sb-field-full">
                <span>Password</span>
                <div className="sb-password-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Enter admin password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="sb-password-toggle"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                  </button>
                </div>
              </label>

              <button
                type="submit"
                className="sb-pill-btn is-primary sb-auth-submit"
                disabled={unlocking || !loginUsername.trim() || !loginPassword.trim()}
              >
                <Lock aria-hidden="true" />
                <span>{unlocking ? 'Signing in...' : 'Sign in to dashboard'}</span>
                <ArrowRight aria-hidden="true" />
              </button>
            </form>

            <div className="sb-auth-footer">
              <Link href="/" className="sb-auth-back-link">
                <ArrowLeft aria-hidden="true" />
                <span>Back to Soft Bakes storefront</span>
              </Link>
            </div>
          </section>
        </div>
      </div>
    )
  }

  return (
    <div className="sb-admin">
      <header className="sb-admin-header">
        <div className="sb-admin-header-inner">
          <div className="sb-admin-brand">
            <Link href="/" className="wordmark" aria-label="Soft Bakes storefront">
              <span>Soft Bakes</span>
              <small>BY SIESTINE</small>
            </Link>
            <span className="sb-admin-tag">Kitchen &amp; Payments</span>
          </div>

          <div className="sb-admin-actions">
            <Link href="/" className="sb-pill-btn">
              <ArrowLeft aria-hidden="true" />
              <span>Storefront</span>
            </Link>
            <button
              type="button"
              className="sb-pill-btn"
              onClick={() => void handleLockAdmin()}
            >
              <LogOut aria-hidden="true" />
              <span>Sign out</span>
            </button>
            <button
              type="button"
              className="sb-pill-btn"
              onClick={exportFilteredCsv}
              disabled={filteredOrders.length === 0}
            >
              <Download aria-hidden="true" />
              <span>Export</span>
            </button>
            <button
              type="button"
              className="sb-pill-btn"
              onClick={() => void loadOrders()}
              disabled={loading}
            >
              <RefreshCw className={loading ? 'spin-icon' : ''} aria-hidden="true" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              className="sb-pill-btn is-primary"
              onClick={() => setShowNewOrderModal(true)}
            >
              <Plus aria-hidden="true" />
              <span>New order</span>
            </button>
          </div>
        </div>
      </header>

      <main className="sb-admin-main">
        {error && (
          <div className="sb-error-banner" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} aria-label="Dismiss error">
              <X aria-hidden="true" />
            </button>
          </div>
        )}

        {saveBanner && (
          <div className="sb-save-banner" role="status">
            <span>
              <Check aria-hidden="true" /> {saveBanner}
            </span>
            <button type="button" onClick={() => setSaveBanner(null)} aria-label="Dismiss notice">
              <X aria-hidden="true" />
            </button>
          </div>
        )}

        <section className="sb-kpi-grid" aria-label="Overview metrics">
          <article className="sb-kpi-card">
            <span className="sb-kpi-icon">
              <Wallet aria-hidden="true" />
            </span>
            <div>
              <span className="sb-kpi-label">Collected</span>
              <strong className="sb-kpi-value">
                {metrics ? formatPeso(metrics.collectedRevenue) : '—'}
              </strong>
              <small>{metrics ? `${metrics.paidCount} paid orders` : 'Loading...'}</small>
            </div>
          </article>

          <article className="sb-kpi-card">
            <span className="sb-kpi-icon is-warm">
              <Clock aria-hidden="true" />
            </span>
            <div>
              <span className="sb-kpi-label">To Verify / Unpaid</span>
              <strong className="sb-kpi-value">
                {metrics
                  ? formatPeso(metrics.pendingVerificationAmount + metrics.unpaidAmount)
                  : '—'}
              </strong>
              <small>
                {metrics
                  ? `${metrics.pendingVerificationCount} to check · ${metrics.unpaidCount} unpaid`
                  : 'Loading...'}
              </small>
            </div>
          </article>

          <article className="sb-kpi-card">
            <span className="sb-kpi-icon">
              <Package aria-hidden="true" />
            </span>
            <div>
              <span className="sb-kpi-label">Active Orders</span>
              <strong className="sb-kpi-value">{metrics ? metrics.activeOrders : '—'}</strong>
              <small>
                {metrics
                  ? `${metrics.ordersByStatus.new} new · ${metrics.ordersByStatus.baking} baking · ${metrics.ordersByStatus.ready} ready`
                  : 'Loading...'}
              </small>
            </div>
          </article>

          <article className="sb-kpi-card">
            <span className="sb-kpi-icon">
              <ChefHat aria-hidden="true" />
            </span>
            <div>
              <span className="sb-kpi-label">Cookies to Bake</span>
              <strong className="sb-kpi-value">{metrics ? metrics.cookiesToBakeTotal : '—'}</strong>
              <small>In active bake queue</small>
            </div>
          </article>
        </section>

        <div className="sb-tabs-row">
          <div className="sb-tabs" role="tablist" aria-label="Dashboard views">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'orders'}
              className={activeTab === 'orders' ? 'sb-tab is-active' : 'sb-tab'}
              onClick={() => setActiveTab('orders')}
            >
              Orders ({orders.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'payments'}
              className={activeTab === 'payments' ? 'sb-tab is-active' : 'sb-tab'}
              onClick={() => setActiveTab('payments')}
            >
              Payments &amp; Receipts ({outstandingQueue.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'bake-queue'}
              className={activeTab === 'bake-queue' ? 'sb-tab is-active' : 'sb-tab'}
              onClick={() => setActiveTab('bake-queue')}
            >
              Bake Queue ({metrics?.cookiesToBakeTotal ?? 0})
            </button>
          </div>
        </div>

        {activeTab === 'orders' && (
          <section>
            <div className="sb-toolbar">
              <div className="sb-search">
                <Search aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Search order ID, name, contact, or GCash ref..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="sb-filters">
                <select
                  aria-label="Filter by order status"
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value as 'all' | OrderStatus)}
                >
                  <option value="all">All Statuses</option>
                  {Object.entries(ORDER_STATUS_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by payment status"
                  value={paymentStatusFilter}
                  onChange={(e) =>
                    setPaymentStatusFilter(e.target.value as 'all' | PaymentStatus)
                  }
                >
                  <option value="all">All Payments</option>
                  {Object.entries(PAYMENT_STATUS_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loading && orders.length === 0 ? (
              <div className="sb-card">
                <p className="sb-empty">Loading orders...</p>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="sb-card sb-empty">
                <strong>No orders yet</strong>
                <p>
                  Orders placed from the storefront Box Builder or logged manually will appear here.
                </p>
              </div>
            ) : (
              <div className="sb-order-cards">
                {filteredOrders.map((order) => {
                  const nextStatus = NEXT_ORDER_STATUS[order.orderStatus]
                  const parsedLocation = splitAddressAndMapUrl(order.deliveryAddress)
                  return (
                    <article
                      key={order.id}
                      className={
                        selectedOrderId === order.id ? 'sb-order-card is-selected' : 'sb-order-card'
                      }
                      onClick={() => setSelectedOrderId(order.id)}
                    >
                      <header className="sb-order-card-head">
                        <div className="sb-order-card-id">
                          <span className="sb-order-id-badge">{order.id}</span>
                          <span className="sb-order-time">{formatShortDate(order.createdAt)}</span>
                          {order.deliveryDate && (
                            <span className="sb-batch-pill">Batch: {order.deliveryDate}</span>
                          )}
                        </div>

                        <div
                          className="sb-order-card-actions"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className={`sb-pill payment-${order.paymentStatus}`}>
                            {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                          </span>
                          <span className={`sb-pill order-${order.orderStatus}`}>
                            {ORDER_STATUS_LABELS[order.orderStatus]}
                          </span>
                          {order.paymentReceiptUrl && (
                            <button
                              type="button"
                              className="sb-receipt-btn"
                              onClick={() => setReceiptModalOrderId(order.id)}
                            >
                              <Eye aria-hidden="true" /> Receipt
                            </button>
                          )}
                          {order.paymentStatus !== 'paid' && order.orderStatus !== 'cancelled' && (
                            <button
                              type="button"
                              className="sb-action-btn is-paid"
                              disabled={savingId === order.id}
                              onClick={() => void handleQuickMarkPaid(order)}
                            >
                              <BadgeCheck aria-hidden="true" /> Mark Paid
                            </button>
                          )}
                          {nextStatus && (
                            <button
                              type="button"
                              className="sb-action-btn"
                              disabled={savingId === order.id}
                              onClick={() => void handleAdvanceStatus(order)}
                            >
                              {ORDER_STATUS_LABELS[nextStatus]}
                              <ArrowRight aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            className="sb-action-btn"
                            onClick={() => setSelectedOrderId(order.id)}
                          >
                            Edit
                          </button>
                        </div>
                      </header>

                      <div className="sb-order-card-grid">
                        <div className="sb-order-col">
                          <span className="sb-col-label">Customer &amp; Location</span>
                          <strong className="sb-customer-name">{order.customerName}</strong>
                          <span className="sb-customer-contact">{order.contact}</span>
                          {parsedLocation.addressText && (
                            <p className="sb-customer-address">{parsedLocation.addressText}</p>
                          )}
                          {parsedLocation.mapUrl && (
                            <a
                              href={parsedLocation.mapUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="sb-map-chip"
                              onClick={(e) => e.stopPropagation()}
                            >
                              Open Google Maps Pin ↗
                            </a>
                          )}
                        </div>

                        <div className="sb-order-col">
                          <span className="sb-col-label">
                            Order Items ({order.boxes.length})
                          </span>
                          <div className="sb-card-boxes-list">
                            {order.boxes.map((b) => (
                              <div key={b.id} className="sb-card-box-item">
                                <div className="sb-card-box-title">
                                  <strong>{formatBoxLabel(b)}</strong>
                                  <span>{formatPeso(b.bundlePrice)}</span>
                                </div>
                                <div className="sb-flavor-chips">
                                  {b.cookies.map((c, idx) => (
                                    <span key={`${b.id}-${c.name}-${idx}`} className="sb-flavor-chip">
                                      {c.quantity}× {c.name}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                          {order.notes && (
                            <p className="sb-order-note-tag">Note: {order.notes}</p>
                          )}
                        </div>

                        <div className="sb-order-col sb-order-pay-col">
                          <span className="sb-col-label">Payment Summary</span>
                          <strong className="sb-order-total-big">
                            {formatPeso(order.totalAmount)}
                          </strong>
                          <span className="sb-pay-method-tag">
                            {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                          </span>
                          {order.paymentReference && (
                            <span className="sb-ref-label">Ref: {order.paymentReference}</span>
                          )}
                          {order.amountPaid > 0 && (
                            <span className="sb-paid-label">
                              Paid: {formatPeso(order.amountPaid)}
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}

            {selectedOrder && (
              <div
                className="sb-drawer-backdrop"
                role="dialog"
                aria-modal="true"
                aria-label={`Order ${selectedOrder.id} details`}
                onClick={() => setSelectedOrderId(null)}
              >
                <aside className="sb-drawer" onClick={(e) => e.stopPropagation()}>
                  <div className="sb-inspector-head">
                    <div>
                      <span className="sb-eyebrow">Order Details</span>
                      <h3>{selectedOrder.id}</h3>
                      <small>{formatShortDate(selectedOrder.createdAt)}</small>
                    </div>
                    <button
                      type="button"
                      className="sb-icon-close"
                      onClick={() => setSelectedOrderId(null)}
                      aria-label="Close details"
                    >
                      <X aria-hidden="true" />
                    </button>
                  </div>

                  <div className="sb-inspector-block">
                    <h4>Customer &amp; Location</h4>
                    <p>
                      <strong>{selectedOrder.customerName}</strong> · {selectedOrder.contact}
                    </p>
                    {(() => {
                      const parsed = splitAddressAndMapUrl(selectedOrder.deliveryAddress)
                      return (
                        <p className="sb-sub">
                          Location: {parsed.addressText || 'Not specified'}
                          {parsed.mapUrl && (
                            <>
                              {' '}
                              <a
                                href={parsed.mapUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="sb-inline-map-link"
                              >
                                Open in Google Maps ↗
                              </a>
                            </>
                          )}
                        </p>
                      )
                    })()}
                    {selectedOrder.deliveryDate && (
                      <p className="sb-sub">Preferred date: {selectedOrder.deliveryDate}</p>
                    )}
                    {selectedOrder.notes && (
                      <p className="sb-sub">Note: {selectedOrder.notes}</p>
                    )}
                  </div>

                  {selectedOrder.paymentReceiptUrl && (
                    <div className="sb-inspector-block">
                      <h4>Uploaded GCash Receipt</h4>
                      <div className="sb-receipt-card">
                        <button
                          type="button"
                          className="sb-receipt-thumb"
                          onClick={() => setReceiptModalOrderId(selectedOrder.id)}
                        >
                          <img
                            src={selectedOrder.paymentReceiptUrl}
                            alt={`Receipt for ${selectedOrder.id}`}
                          />
                        </button>
                        <div className="sb-receipt-info">
                          <strong>{formatPeso(selectedOrder.totalAmount)}</strong>
                          <small>
                            {selectedOrder.paymentReference
                              ? `Ref: ${selectedOrder.paymentReference}`
                              : 'No ref # typed'}
                          </small>
                          <div className="sb-receipt-actions">
                            <button
                              type="button"
                              className="sb-action-btn"
                              onClick={() => setReceiptModalOrderId(selectedOrder.id)}
                            >
                              <Eye aria-hidden="true" /> Enlarge
                            </button>
                            {selectedOrder.paymentStatus !== 'paid' && (
                              <button
                                type="button"
                                className="sb-action-btn is-paid"
                                onClick={() => void handleQuickMarkPaid(selectedOrder)}
                              >
                                <BadgeCheck aria-hidden="true" /> Verify &amp; Paid
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="sb-inspector-block">
                    <h4>Boxes ({selectedOrder.boxes.length})</h4>
                    {selectedOrder.boxes.map((box, index) => (
                      <div key={box.id} className="sb-box-card">
                        <div className="sb-box-card-head">
                          <strong>
                            #{index + 1} · {formatBoxLabel(box)}
                          </strong>
                          <span>{formatPeso(box.bundlePrice)}</span>
                        </div>
                        <small>
                          {box.cookies.map((c) => `${c.quantity}× ${c.name}`).join(', ')}
                        </small>
                      </div>
                    ))}
                  </div>

                  <form className="sb-form" onSubmit={handleSaveInspector}>
                    <div className="sb-form-grid">
                      <label>
                        <span>Order Status</span>
                        <select
                          value={editOrderStatus}
                          onChange={(e) => setEditOrderStatus(e.target.value as OrderStatus)}
                        >
                          {Object.entries(ORDER_STATUS_LABELS).map(([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label>
                        <span>Payment Status</span>
                        <select
                          value={editPaymentStatus}
                          onChange={(e) => {
                            const nextPay = e.target.value as PaymentStatus
                            setEditPaymentStatus(nextPay)
                            if (nextPay === 'paid' && (Number(editAmountPaid) || 0) === 0) {
                              setEditAmountPaid(String(selectedOrder.totalAmount))
                            } else if (nextPay === 'unpaid' || nextPay === 'refunded') {
                              setEditAmountPaid('0')
                            }
                          }}
                        >
                          {Object.entries(PAYMENT_STATUS_LABELS).map(([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label>
                        <span>Payment Method</span>
                        <select
                          value={editPaymentMethod}
                          onChange={(e) => setEditPaymentMethod(e.target.value as PaymentMethod)}
                        >
                          {Object.entries(PAYMENT_METHOD_LABELS).map(([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label>
                        <span>Amount Paid (₱)</span>
                        <input
                          type="number"
                          min={0}
                          value={editAmountPaid}
                          onChange={(e) => setEditAmountPaid(e.target.value)}
                        />
                      </label>

                      <label>
                        <span>Preferred Date</span>
                        <input
                          type="date"
                          value={editDeliveryDate}
                          onChange={(e) => setEditDeliveryDate(e.target.value)}
                        />
                      </label>

                      <label>
                        <span>GCash Ref #</span>
                        <input
                          type="text"
                          value={editPaymentReference}
                          onChange={(e) => setEditPaymentReference(e.target.value)}
                        />
                      </label>
                    </div>

                    <label className="sb-field-full">
                      <span>Customer Location / Address</span>
                      <input
                        type="text"
                        placeholder="Brgy. / Street / Pickup"
                        value={editDeliveryAddress}
                        onChange={(e) => setEditDeliveryAddress(e.target.value)}
                      />
                    </label>

                    <label className="sb-field-full">
                      <span>Notes</span>
                      <textarea
                        rows={2}
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                      />
                    </label>

                    {drawerError && (
                      <div className="sb-alert" role="alert">
                        <span>{drawerError}</span>
                      </div>
                    )}

                    <div className="sb-inspector-actions">
                      <button
                        type="submit"
                        className="sb-pill-btn is-primary"
                        disabled={savingId === selectedOrder.id}
                      >
                        <Check aria-hidden="true" />
                        <span>{savingId === selectedOrder.id ? 'Saving...' : 'Save'}</span>
                      </button>
                      <button
                        type="button"
                        className="sb-pill-btn is-danger"
                        disabled={savingId === selectedOrder.id}
                        onClick={() => void handleDeleteOrder(selectedOrder.id)}
                      >
                        <Trash2 aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </form>
                </aside>
              </div>
            )}
          </section>
        )}

        {activeTab === 'payments' && (
          <section className="sb-payments-view">
            <div className="sb-methods-grid">
              {metrics &&
                (['gcash', 'cash'] as PaymentMethod[]).map((method) => {
                  const bucket = metrics.paymentsByMethod[method]
                  const pct =
                    bucket.total > 0 ? Math.round((bucket.collected / bucket.total) * 100) : 0
                  return (
                    <article key={method} className="sb-card sb-method-card">
                      <div className="sb-method-head">
                        <span className="sb-kpi-icon">
                          <CreditCard aria-hidden="true" />
                        </span>
                        <strong>{PAYMENT_METHOD_LABELS[method]}</strong>
                        <span className="sb-pill">{bucket.count} orders</span>
                      </div>
                      <div className="sb-method-amounts">
                        <div>
                          <small>Collected</small>
                          <strong>{formatPeso(bucket.collected)}</strong>
                        </div>
                        <div>
                          <small>Expected Total</small>
                          <span>{formatPeso(bucket.total)}</span>
                        </div>
                      </div>
                      <div className="sb-progress" aria-hidden="true">
                        <div style={{ width: `${pct}%` }} />
                      </div>
                    </article>
                  )
                })}
            </div>

            <div className="sb-card">
              <div className="sb-card-head">
                <h3>Receipts &amp; Unpaid Orders</h3>
                <p>Check uploaded GCash receipts and confirm payments.</p>
              </div>
              {outstandingQueue.length === 0 ? (
                <div className="sb-empty">
                  <strong>All caught up</strong>
                  <p>No pending receipts or unpaid orders right now.</p>
                </div>
              ) : (
                <div className="sb-table-wrap">
                  <table className="sb-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Customer</th>
                        <th>Method &amp; Ref</th>
                        <th>Receipt</th>
                        <th>Amount Due</th>
                        <th>Status</th>
                        <th className="text-right">Verify</th>
                      </tr>
                    </thead>
                    <tbody>
                      {outstandingQueue.map((order) => (
                        <tr key={order.id}>
                          <td>
                            <strong className="sb-order-id">{order.id}</strong>
                            <span className="sb-sub">{formatShortDate(order.createdAt)}</span>
                          </td>
                          <td>
                            <strong>{order.customerName}</strong>
                            <span className="sb-sub">{order.contact}</span>
                          </td>
                          <td>
                            <strong>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</strong>
                            <span className="sb-sub">{order.paymentReference || 'No ref #'}</span>
                          </td>
                          <td>
                            {order.paymentReceiptUrl ? (
                              <button
                                type="button"
                                className="sb-receipt-btn"
                                onClick={() => setReceiptModalOrderId(order.id)}
                              >
                                <Receipt aria-hidden="true" /> View Receipt
                              </button>
                            ) : (
                              <span className="sb-sub">None</span>
                            )}
                          </td>
                          <td>
                            <strong>{formatPeso(order.totalAmount - order.amountPaid)}</strong>
                          </td>
                          <td>
                            <span className={`sb-pill payment-${order.paymentStatus}`}>
                              {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                            </span>
                          </td>
                          <td className="text-right">
                            <div className="sb-row-actions">
                              <button
                                type="button"
                                className="sb-action-btn is-paid"
                                disabled={savingId === order.id}
                                onClick={() => void handleQuickMarkPaid(order)}
                              >
                                <BadgeCheck aria-hidden="true" /> Mark Paid
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'bake-queue' && (
          <section className="sb-card">
            <div className="sb-card-head">
              <h3>Bake Prep Sheet</h3>
              <p>Total cookies needed across New, Confirmed, and Baking orders.</p>
            </div>
            <div className="sb-bake-grid">
              {metrics?.cookiesToBakeByFlavor.map((item) => {
                const product = PRODUCTS.find((p) => p.name === item.name)
                return (
                  <article key={item.name} className="sb-bake-card">
                    {product && <img src={product.image} alt="" />}
                    <div className="sb-bake-info">
                      <span className="sb-eyebrow">{item.category}</span>
                      <strong>{item.name}</strong>
                    </div>
                    <div className="sb-bake-qty">
                      <strong>{item.quantity}</strong>
                      <small>pcs</small>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )}
      </main>

      {receiptModalOrder && receiptModalOrder.paymentReceiptUrl && (
        <div
          className="sb-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Payment receipt for ${receiptModalOrder.id}`}
          onClick={() => setReceiptModalOrderId(null)}
        >
          <div className="sb-modal sb-receipt-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sb-inspector-head">
              <div>
                <span className="sb-eyebrow">GCash Receipt Check</span>
                <h3>
                  {receiptModalOrder.id} · {receiptModalOrder.customerName}
                </h3>
                <small>
                  Amount: {formatPeso(receiptModalOrder.totalAmount)}
                  {receiptModalOrder.paymentReference
                    ? ` · Ref: ${receiptModalOrder.paymentReference}`
                    : ''}
                </small>
              </div>
              <button
                type="button"
                className="sb-icon-close"
                onClick={() => setReceiptModalOrderId(null)}
                aria-label="Close receipt preview"
              >
                <X aria-hidden="true" />
              </button>
            </div>

            <div className="sb-receipt-full-wrap">
              <img
                src={receiptModalOrder.paymentReceiptUrl}
                alt={`Payment receipt for ${receiptModalOrder.id}`}
              />
            </div>

            <div className="sb-receipt-modal-foot">
              <span className={`sb-pill payment-${receiptModalOrder.paymentStatus}`}>
                {PAYMENT_STATUS_LABELS[receiptModalOrder.paymentStatus]}
              </span>
              <div className="sb-row-actions">
                {receiptModalOrder.paymentStatus !== 'paid' && (
                  <button
                    type="button"
                    className="sb-pill-btn is-primary"
                    disabled={savingId === receiptModalOrder.id}
                    onClick={async () => {
                      await handleQuickMarkPaid(receiptModalOrder)
                      setReceiptModalOrderId(null)
                    }}
                  >
                    <BadgeCheck aria-hidden="true" />
                    <span>Verify &amp; Mark Paid</span>
                  </button>
                )}
                <button
                  type="button"
                  className="sb-pill-btn"
                  onClick={() => setReceiptModalOrderId(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showNewOrderModal && (
        <div
          className="sb-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Log manual order"
          onClick={() => setShowNewOrderModal(false)}
        >
          <div className="sb-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sb-inspector-head">
              <div>
                <span className="sb-eyebrow">Walk-in / DM Order</span>
                <h3>New Manual Order</h3>
              </div>
              <button
                type="button"
                className="sb-icon-close"
                onClick={() => setShowNewOrderModal(false)}
                aria-label="Close modal"
              >
                <X aria-hidden="true" />
              </button>
            </div>

            <form className="sb-form" onSubmit={handleCreateManualOrder}>
              {createError && (
                <p className="checkout-error" role="alert">
                  {createError}
                </p>
              )}

              <div className="sb-form-grid">
                <label>
                  <span>Customer Name *</span>
                  <input
                    type="text"
                    required
                    value={newCustomerName}
                    onChange={(e) => setNewCustomerName(e.target.value)}
                  />
                </label>
                <label>
                  <span>Phone or IG Handle *</span>
                  <input
                    type="text"
                    required
                    value={newContact}
                    onChange={(e) => setNewContact(e.target.value)}
                  />
                </label>
              </div>

              <div className="sb-form-grid">
                <label>
                  <span>Preferred Date</span>
                  <input
                    type="date"
                    value={newDeliveryDate}
                    onChange={(e) => setNewDeliveryDate(e.target.value)}
                  />
                </label>
                <label>
                  <span>Customer Location / Address</span>
                  <input
                    type="text"
                    placeholder="Brgy. / City or Pickup"
                    value={newDeliveryAddress}
                    onChange={(e) => setNewDeliveryAddress(e.target.value)}
                  />
                </label>
              </div>

              <div className="manual-box-builder">
                <div className="manual-box-header">
                  <strong>
                    Box ({newBoxSlots.length} / {newBoxSize} cookies)
                  </strong>
                  <div className="manual-box-size-btns">
                    <button
                      type="button"
                      className={newBoxSize === 1 ? 'preset-chip is-selected' : 'preset-chip'}
                      onClick={() => handleNewBoxSizeChange(1)}
                    >
                      Solo (1)
                    </button>
                    <button
                      type="button"
                      className={newBoxSize === 4 ? 'preset-chip is-selected' : 'preset-chip'}
                      onClick={() => handleNewBoxSizeChange(4)}
                    >
                      Box of 4
                    </button>
                    <button
                      type="button"
                      className={newBoxSize === 6 ? 'preset-chip is-selected' : 'preset-chip'}
                      onClick={() => handleNewBoxSizeChange(6)}
                    >
                      Box of 6
                    </button>
                  </div>
                </div>
                <div className="manual-flavor-list">
                  {PRODUCTS.map((product) => {
                    const qty =
                      newBoxEval.items.find((i) => i.product.name === product.name)?.quantity ?? 0
                    return (
                      <div key={product.id} className="manual-flavor-row">
                        <span>
                          {product.name} <small>({product.category})</small>
                        </span>
                        <div className="builder-qty-stepper">
                          <button
                            type="button"
                            className="qty-btn"
                            disabled={qty === 0}
                            onClick={() => removeCookieFromManualBox(product.name)}
                            aria-label={`Remove one ${product.name}`}
                          >
                            <Minus aria-hidden="true" />
                          </button>
                          <span className="qty-value">{qty}</span>
                          <button
                            type="button"
                            className="qty-btn"
                            disabled={newBoxSlots.length >= newBoxSize}
                            onClick={() => addCookieToManualBox(product.name)}
                            aria-label={`Add one ${product.name}`}
                          >
                            <Plus aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
                <div className="manual-box-summary">
                  <span>
                    {newBoxEval.bundleTier
                      ? `${newBoxEval.bundleTier} · Box of ${newBoxSize} (×${newBoxQty})`
                      : 'Select cookies'}
                  </span>
                  <div className="manual-qty-and-total">
                    <div className="builder-qty-stepper" aria-label="Box quantity">
                      <button
                        type="button"
                        className="qty-btn"
                        disabled={newBoxQty <= 1}
                        onClick={() => setNewBoxQty((q) => Math.max(1, q - 1))}
                        aria-label="Decrease box quantity"
                      >
                        <Minus aria-hidden="true" />
                      </button>
                      <span className="qty-value">{newBoxQty}</span>
                      <button
                        type="button"
                        className="qty-btn"
                        onClick={() => setNewBoxQty((q) => Math.min(20, q + 1))}
                        aria-label="Increase box quantity"
                      >
                        <Plus aria-hidden="true" />
                      </button>
                    </div>
                    <strong>
                      {newBoxEval.bundlePrice !== null
                        ? formatPeso(newBoxEval.bundlePrice * newBoxQty)
                        : `${newBoxSize - newBoxSlots.length} slots left`}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="sb-form-grid">
                <label>
                  <span>Payment Method</span>
                  <select
                    value={newPaymentMethod}
                    onChange={(e) => setNewPaymentMethod(e.target.value as PaymentMethod)}
                  >
                    {Object.entries(PAYMENT_METHOD_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Payment Status</span>
                  <select
                    value={newPaymentStatus}
                    onChange={(e) => setNewPaymentStatus(e.target.value as PaymentStatus)}
                  >
                    {Object.entries(PAYMENT_STATUS_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>GCash Reference #</span>
                  <input
                    type="text"
                    value={newPaymentRef}
                    onChange={(e) => setNewPaymentRef(e.target.value)}
                  />
                </label>
                <label>
                  <span>Notes</span>
                  <input
                    type="text"
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                  />
                </label>
              </div>

              <div className="sb-inspector-actions">
                <button
                  type="submit"
                  className="sb-pill-btn is-primary"
                  disabled={creatingOrder || !newBoxEval.isComplete}
                >
                  <span>{creatingOrder ? 'Creating...' : 'Create Order'}</span>
                </button>
                <button
                  type="button"
                  className="sb-pill-btn"
                  onClick={() => setShowNewOrderModal(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
