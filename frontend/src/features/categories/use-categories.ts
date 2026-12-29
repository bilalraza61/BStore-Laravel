import { useEffect, useState } from 'react'
import { api } from '../../lib/api/client'
import { savedResponse } from '../../lib/page-data'
import { savedNames } from '../products/saved-names'
import type { ApiList, Category } from '../../types/api'

/**
 * The category tree is shared by the header, footer and mobile drawer, so it is
 * fetched once and cached at module level (like the store name). Empty array is
 * a valid fallback while the request is in flight or if the backend is down.
 */
let cache: Promise<Category[]> | null = null

export function loadCategories(): Promise<Category[]> {
  if (!cache) {
    cache = api<ApiList<Category>>('/categories', { cart: false })
      .then((response) => response.data)
      .catch(() => {
        cache = null
        return [] as Category[]
      })
  }
  return cache
}

export function useCategories(): { categories: Category[]; loading: boolean } {
  const [categories, setCategories] = useState<Category[]>(() => savedResponse(savedNames.categories) ?? [])
  const [loading, setLoading] = useState(() => savedResponse(savedNames.categories) === null)

  useEffect(() => {
    let active = true
    void loadCategories().then((value) => {
      if (!active) return
      // An empty list is also what a failed request gives, so it never replaces a real one.
      setCategories((current) => (value.length > 0 ? value : current))
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [])

  return { categories, loading }
}
