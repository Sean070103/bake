'use client'

import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react'
import { useCart } from '@/components/cart-context'
import { BITE_TREATS, CHRISTMAS_TAG_PRICE, formatPeso } from '@/lib/bakery'

export function CartDrawer() {
  const {
    bagEvaluations,
    tubEvaluations,
    totalItemsCount,
    cartSubtotal,
    cartOpen,
    setCartOpen,
    setCheckoutOpen,
    toastMessage,
    dismissToast,
    updateBagBoxQty,
    removeBagBox,
    addBiteTub,
    updateTubQty,
    toggleTubChristmasTag,
    removeTubFromOrder,
    clearCart,
  } = useCart()

  function handleProceedToCheckout() {
    setCartOpen(false)
    setCheckoutOpen(true)
  }

  return (
    <>
      {toastMessage && !cartOpen && (
        <div className="sb-cart-toast" role="status" aria-live="polite">
          <span>
            <ShoppingBag aria-hidden="true" />
            {toastMessage}
          </span>
          <button
            type="button"
            className="sb-cart-toast-btn"
            onClick={() => {
              dismissToast()
              setCartOpen(true)
            }}
          >
            View Cart ({totalItemsCount})
          </button>
          <button
            type="button"
            className="sb-cart-toast-close"
            onClick={dismissToast}
            aria-label="Dismiss notification"
          >
            <X aria-hidden="true" />
          </button>
        </div>
      )}

      {cartOpen && (
        <div
          className="sb-cart-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Your Soft Bakes Cart"
          onClick={() => setCartOpen(false)}
        >
          <aside className="sb-cart-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="sb-cart-head">
              <div>
                <span className="builder-eyebrow">Your Sweet Bag</span>
                <h4>
                  Cart ({totalItemsCount} {totalItemsCount === 1 ? 'item' : 'items'})
                </h4>
              </div>
              <button
                type="button"
                className="inspector-close"
                onClick={() => setCartOpen(false)}
                aria-label="Close cart"
              >
                <X aria-hidden="true" />
              </button>
            </div>

            <div className="sb-cart-body">
              {totalItemsCount === 0 ? (
                <div className="sb-cart-empty">
                  <div className="sb-cart-empty-icon">
                    <ShoppingBag aria-hidden="true" />
                  </div>
                  <strong>Your cart is empty</strong>
                  <p>
                    Add single cookies, build a discounted box of 4 or 6, or grab a Snackable Bite
                    tub below.
                  </p>
                  <div className="sb-cart-empty-actions">
                    <a
                      href="#box-builder"
                      className="button button-dark"
                      onClick={() => setCartOpen(false)}
                    >
                      Build a Cookie Box <ArrowRight aria-hidden="true" />
                    </a>
                    <div className="sb-cart-quick-tubs">
                      {BITE_TREATS.map((bite) => (
                        <button
                          key={bite.id}
                          type="button"
                          className="preset-chip"
                          onClick={() => addBiteTub(bite.id, false, 1)}
                        >
                          <Plus aria-hidden="true" /> {bite.name} ({formatPeso(bite.unitPrice)})
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="sb-cart-list">
                  {bagEvaluations.map((entry, idx) => {
                    const lineTotal = (entry.eval.bundlePrice ?? entry.eval.menuTotal) * entry.quantity
                    return (
                      <div className="sb-cart-item" key={entry.id}>
                        <div className="sb-cart-item-info">
                          <strong>
                            {entry.size === 1
                              ? `Solo Cookie #${idx + 1}`
                              : `Box of ${entry.size} · ${entry.eval.bundleTier}`}
                          </strong>
                          <small>
                            {entry.eval.items
                              .map((item) => `${item.quantity}× ${item.product.name}`)
                              .join(', ')}
                          </small>
                        </div>

                        <div className="sb-cart-item-controls">
                          <div className="bag-qty-inline">
                            <button
                              type="button"
                              onClick={() => updateBagBoxQty(entry.id, -1)}
                              aria-label="Decrease quantity"
                            >
                              <Minus aria-hidden="true" />
                            </button>
                            <span>{entry.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateBagBoxQty(entry.id, 1)}
                              aria-label="Increase quantity"
                            >
                              <Plus aria-hidden="true" />
                            </button>
                          </div>
                          <strong>{formatPeso(lineTotal)}</strong>
                          <button
                            type="button"
                            className="sb-cart-remove"
                            onClick={() => removeBagBox(entry.id)}
                            aria-label="Remove item"
                          >
                            <Trash2 aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )
                  })}

                  {tubEvaluations.map((tub) => (
                    <div className="sb-cart-item" key={tub.id}>
                      <div className="sb-cart-item-info">
                        <strong>
                          {tub.bite.name} · {tub.bite.countLabel}
                        </strong>
                        <div className="tub-bag-meta">
                          <button
                            type="button"
                            className={tub.christmasTag ? 'tub-tag-pill is-on' : 'tub-tag-pill'}
                            onClick={() => toggleTubChristmasTag(tub.id)}
                          >
                            {tub.christmasTag
                              ? `✓ Christmas tag (+₱${CHRISTMAS_TAG_PRICE})`
                              : `+ Add Christmas tag (₱${CHRISTMAS_TAG_PRICE})`}
                          </button>
                        </div>
                      </div>

                      <div className="sb-cart-item-controls">
                        <div className="bag-qty-inline">
                          <button
                            type="button"
                            onClick={() => updateTubQty(tub.id, -1)}
                            aria-label={`Decrease ${tub.bite.name} quantity`}
                          >
                            <Minus aria-hidden="true" />
                          </button>
                          <span>{tub.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateTubQty(tub.id, 1)}
                            aria-label={`Increase ${tub.bite.name} quantity`}
                          >
                            <Plus aria-hidden="true" />
                          </button>
                        </div>
                        <strong>{formatPeso(tub.lineTotal)}</strong>
                        <button
                          type="button"
                          className="sb-cart-remove"
                          onClick={() => removeTubFromOrder(tub.id)}
                          aria-label={`Remove ${tub.bite.name}`}
                        >
                          <Trash2 aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {totalItemsCount > 0 && (
              <div className="sb-cart-foot">
                <div className="sb-cart-subtotal-row">
                  <span>Order Subtotal</span>
                  <strong>{formatPeso(cartSubtotal)}</strong>
                </div>
                <small className="sb-cart-note">
                  Choose GCash (with QR) or Cash + pin your home in checkout.
                </small>
                <div className="sb-cart-foot-actions">
                  <button
                    type="button"
                    className="sb-cart-clear-btn"
                    onClick={clearCart}
                  >
                    Clear cart
                  </button>
                  <button
                    type="button"
                    className="button button-dark sb-cart-checkout-btn"
                    onClick={handleProceedToCheckout}
                  >
                    Checkout · {formatPeso(cartSubtotal)}
                    <ArrowRight aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  )
}
