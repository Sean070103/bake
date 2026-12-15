'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  type BiteTreat,
  type BoxSize,
  type BoxSlotEvaluation,
  CHRISTMAS_TAG_PRICE,
  evaluateBox,
  findBiteTreat,
  findProductByName,
} from '@/lib/bakery'

export type BagBox = {
  id: string
  size: BoxSize
  selectedNames: string[]
  quantity: number
}

export type TubBagItem = {
  id: string
  biteId: string
  christmasTag: boolean
  quantity: number
}

export type EvaluatedBagBox = BagBox & {
  eval: BoxSlotEvaluation
}

export type EvaluatedTubItem = TubBagItem & {
  bite: BiteTreat
  unitTotal: number
  lineTotal: number
}

type CartContextValue = {
  bag: BagBox[]
  tubBag: TubBagItem[]
  bagEvaluations: EvaluatedBagBox[]
  tubEvaluations: EvaluatedTubItem[]
  totalItemsCount: number
  cartSubtotal: number
  cartOpen: boolean
  setCartOpen: (open: boolean) => void
  checkoutOpen: boolean
  setCheckoutOpen: (open: boolean) => void
  toastMessage: string | null
  dismissToast: () => void
  addCookieBox: (size: BoxSize, selectedNames: string[], quantity?: number) => void
  addSoloCookieToCart: (name: string) => void
  updateBagBoxQty: (id: string, delta: number) => void
  removeBagBox: (id: string) => void
  addBiteTub: (biteId: string, christmasTag?: boolean, quantity?: number) => void
  updateTubQty: (id: string, delta: number) => void
  toggleTubChristmasTag: (id: string) => void
  removeTubFromOrder: (id: string) => void
  clearCart: () => void
}

const STORAGE_KEY = 'softbakes_cart_v1'
const CartContext = createContext<CartContextValue | null>(null)

function boxSignature(size: BoxSize, selectedNames: string[]): string {
  return `${size}:${[...selectedNames].sort().join('|')}`
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [bag, setBag] = useState<BagBox[]>([])
  const [tubBag, setTubBag] = useState<TubBagItem[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { bag?: BagBox[]; tubBag?: TubBagItem[] }
        if (Array.isArray(parsed.bag)) setBag(parsed.bag)
        if (Array.isArray(parsed.tubBag)) setTubBag(parsed.tubBag)
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true)
    }
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ bag, tubBag }))
    } catch {
      // Ignore storage quota errors
    }
  }, [bag, tubBag, hydrated])

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg)
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null)
    }, 3400)
  }, [])

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    setToastMessage(null)
  }, [])

  const addCookieBox = useCallback(
    (size: BoxSize, selectedNames: string[], quantity = 1) => {
      const ev = evaluateBox(size, selectedNames)
      if (!ev.isComplete || !ev.bundleTier) return
      const cleanQty = Math.max(1, Math.min(20, Math.round(quantity)))
      const sig = boxSignature(size, selectedNames)

      setBag((current) => {
        const matchIdx = current.findIndex(
          (entry) => boxSignature(entry.size, entry.selectedNames) === sig,
        )
        if (matchIdx !== -1) {
          return current.map((entry, i) =>
            i === matchIdx
              ? { ...entry, quantity: Math.min(20, entry.quantity + cleanQty) }
              : entry,
          )
        }
        return [
          ...current,
          {
            id: `box-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            size,
            selectedNames: [...selectedNames],
            quantity: cleanQty,
          },
        ]
      })

      showToast(
        size === 1
          ? `Added Solo (${selectedNames[0]}) to cart`
          : `Added Box of ${size} (${ev.bundleTier}) to cart`,
      )
    },
    [showToast],
  )

  const addSoloCookieToCart = useCallback(
    (name: string) => {
      const product = findProductByName(name)
      if (!product) return
      addCookieBox(1, [product.name], 1)
    },
    [addCookieBox],
  )

  const updateBagBoxQty = useCallback((id: string, delta: number) => {
    setBag((current) =>
      current.flatMap((box) => {
        if (box.id !== id) return [box]
        const nextQty = box.quantity + delta
        return nextQty <= 0 ? [] : [{ ...box, quantity: Math.min(20, nextQty) }]
      }),
    )
  }, [])

  const removeBagBox = useCallback((id: string) => {
    setBag((current) => current.filter((box) => box.id !== id))
  }, [])

  const addBiteTub = useCallback(
    (biteId: string, christmasTag = false, quantity = 1) => {
      const bite = findBiteTreat(biteId)
      if (!bite) return
      const cleanQty = Math.max(1, Math.min(20, Math.round(quantity)))

      setTubBag((current) => {
        const existing = current.find(
          (t) => t.biteId === bite.id && t.christmasTag === christmasTag,
        )
        if (existing) {
          return current.map((t) =>
            t.id === existing.id
              ? { ...t, quantity: Math.min(20, t.quantity + cleanQty) }
              : t,
          )
        }
        return [
          ...current,
          {
            id: `tub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            biteId: bite.id,
            christmasTag,
            quantity: cleanQty,
          },
        ]
      })

      showToast(`Added ${bite.name} tub to cart`)
    },
    [showToast],
  )

  const updateTubQty = useCallback((id: string, delta: number) => {
    setTubBag((current) =>
      current.flatMap((tub) => {
        if (tub.id !== id) return [tub]
        const nextQty = tub.quantity + delta
        return nextQty <= 0 ? [] : [{ ...tub, quantity: Math.min(20, nextQty) }]
      }),
    )
  }, [])

  const toggleTubChristmasTag = useCallback((id: string) => {
    setTubBag((current) =>
      current.map((tub) => (tub.id === id ? { ...tub, christmasTag: !tub.christmasTag } : tub)),
    )
  }, [])

  const removeTubFromOrder = useCallback((id: string) => {
    setTubBag((current) => current.filter((tub) => tub.id !== id))
  }, [])

  const clearCart = useCallback(() => {
    setBag([])
    setTubBag([])
  }, [])

  const bagEvaluations = useMemo<EvaluatedBagBox[]>(
    () =>
      bag.map((b) => ({
        ...b,
        eval: evaluateBox(b.size, b.selectedNames),
      })),
    [bag],
  )

  const tubEvaluations = useMemo<EvaluatedTubItem[]>(
    () =>
      tubBag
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
        .filter((item): item is EvaluatedTubItem => item !== null),
    [tubBag],
  )

  const totalItemsCount = useMemo(
    () =>
      bag.reduce((sum, item) => sum + item.quantity, 0) +
      tubEvaluations.reduce((sum, item) => sum + item.quantity, 0),
    [bag, tubEvaluations],
  )

  const cartSubtotal = useMemo(() => {
    const cookieTotal = bagEvaluations.reduce(
      (sum, item) => sum + (item.eval.bundlePrice ?? item.eval.menuTotal) * item.quantity,
      0,
    )
    const tubTotal = tubEvaluations.reduce((sum, item) => sum + item.lineTotal, 0)
    return cookieTotal + tubTotal
  }, [bagEvaluations, tubEvaluations])

  return (
    <CartContext.Provider
      value={{
        bag,
        tubBag,
        bagEvaluations,
        tubEvaluations,
        totalItemsCount,
        cartSubtotal,
        cartOpen,
        setCartOpen,
        checkoutOpen,
        setCheckoutOpen,
        toastMessage,
        dismissToast,
        addCookieBox,
        addSoloCookieToCart,
        updateBagBoxQty,
        removeBagBox,
        addBiteTub,
        updateTubQty,
        toggleTubChristmasTag,
        removeTubFromOrder,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext)
  if (!ctx) {
    throw new Error('useCart must be used inside a CartProvider.')
  }
  return ctx
}
