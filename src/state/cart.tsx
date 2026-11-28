import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getMessages } from '../i18n'
import { api, ApiError } from '../lib/api'
import type { Cart } from '../lib/types'

const EMPTY: Cart = { id: null, items: [], originalTotal: '0.00', discountTotal: '0.00', total: '0.00', hasAvailabilityIssues: false }

type CartValue = {
  cart: Cart
  count: number
  isOpen: boolean
  busy: boolean
  error: string | null
  open: () => void
  close: () => void
  reload: () => Promise<void>
  add: (variantId: number, quantity?: number) => Promise<boolean>
  setQuantity: (itemId: number, quantity: number) => Promise<void>
  remove: (itemId: number) => Promise<void>
  clearError: () => void
}

const CartContext = createContext<CartValue | null>(null)

function describe(error: unknown) {
  const t = getMessages()
  if (error instanceof ApiError) {
    const data = error.data as { code?: string; remainingToAddMl?: number } | null
    if (data?.code === 'CART_AVAILABILITY_CONFLICT') {
      return data.remainingToAddMl ? t.errors.cartOnlyLeft(data.remainingToAddMl) : t.errors.cartUnavailable
    }
    return error.message
  }
  return t.errors.cartUpdate
}

export function CartProvider({ children, version }: { children: ReactNode; version: number }) {
  const [cart, setCart] = useState<Cart>(EMPTY)
  const [isOpen, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      setCart(await api<Cart>('/cart'))
    } catch {
      setCart(EMPTY)
    }
  }, [])

  // version changes when the customer signs in or out: their bag changes with them.
  useEffect(() => {
    void reload()
  }, [reload, version])

  const mutate = useCallback(async (request: () => Promise<Cart>) => {
    setBusy(true)
    setError(null)
    try {
      setCart(await request())
      return true
    } catch (caught) {
      setError(describe(caught))
      return false
    } finally {
      setBusy(false)
    }
  }, [])

  const add = useCallback(
    async (variantId: number, quantity = 1) => {
      const ok = await mutate(() => api<Cart>('/cart/items', { method: 'POST', body: { variantId, quantity } }))
      if (ok) setOpen(true)
      return ok
    },
    [mutate],
  )

  const setQuantity = useCallback(
    async (itemId: number, quantity: number) => {
      await mutate(() => api<Cart>(`/cart/items/${itemId}`, { method: 'PATCH', body: { quantity } }))
    },
    [mutate],
  )

  const remove = useCallback(
    async (itemId: number) => {
      await mutate(() => api<Cart>(`/cart/items/${itemId}`, { method: 'DELETE' }))
    },
    [mutate],
  )

  const value = useMemo<CartValue>(
    () => ({
      cart,
      count: cart.items.reduce((sum, item) => sum + item.quantity, 0),
      isOpen,
      busy,
      error,
      open: () => setOpen(true),
      close: () => setOpen(false),
      reload,
      add,
      setQuantity,
      remove,
      clearError: () => setError(null),
    }),
    [cart, isOpen, busy, error, reload, add, setQuantity, remove],
  )
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const value = useContext(CartContext)
  if (!value) throw new Error('useCart must be used inside CartProvider')
  return value
}
