import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useIsPrerendered } from '../../lib/page-data'
import type { ProductCardData } from '../products/product-card'
import { WishlistContext } from './wishlist-context'

/** Wishlist lives in the browser only (no backend endpoint yet), like the stored store name. */
const STORAGE_KEY = 'sm_wishlist'

function readStored(): ProductCardData[] {
  if (typeof window === 'undefined') return []
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(parsed) ? (parsed as ProductCardData[]) : []
  } catch {
    return []
  }
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [stored, setItems] = useState<ProductCardData[]>(readStored)
  const prerendered = useIsPrerendered()
  const items = useMemo(() => (prerendered ? [] : stored), [prerendered, stored])

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
    } catch {
      /* storage full or unavailable; the in-memory list still works */
    }
  }, [stored])

  const has = useCallback((id: number) => items.some((item) => item.id === id), [items])

  const toggle = useCallback((product: ProductCardData) => {
    setItems((prev) =>
      prev.some((item) => item.id === product.id)
        ? prev.filter((item) => item.id !== product.id)
        : [product, ...prev],
    )
  }, [])

  const remove = useCallback((id: number) => setItems((prev) => prev.filter((item) => item.id !== id)), [])

  const clear = useCallback(() => setItems([]), [])

  const value = useMemo(
    () => ({ items, count: items.length, has, toggle, remove, clear }),
    [items, has, toggle, remove, clear],
  )

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}
