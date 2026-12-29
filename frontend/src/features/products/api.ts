import { api } from '../../lib/api/client'
import type { ApiItem, ApiList, Brand, Product, ProductDetail, SearchSuggestions } from '../../types/api'

// Brands are scoped to a category (and its descendants) when one is given.
export const fetchBrands = (category?: string, signal?: AbortSignal) =>
  api<ApiList<Brand>>('/brands', { query: category ? { category } : undefined, signal, cart: false })

export type ProductQuery = {
  category?: string
  brand?: string
  vendor?: string
  search?: string
  sort?: string
  per_page?: number
  page?: number
}

export const fetchProducts = (params: ProductQuery, signal?: AbortSignal) =>
  api<ApiList<Product>>('/products', { query: params, signal, cart: false })

export const fetchProductCount = async (params: ProductQuery, signal?: AbortSignal) => {
  const response = await fetchProducts({ ...params, per_page: 1 }, signal)
  return response.meta?.total ?? response.data.length
}

const requestProduct = (slug: string, signal?: AbortSignal) =>
  api<ApiItem<ProductDetail>>(`/products/${slug}`, { signal, cart: false })

let early: { slug: string; request: ReturnType<typeof requestProduct> } | null = null

/** Asks for a product while its page is still being downloaded; fetchProduct picks it up once. */
export function requestProductEarly(slug: string) {
  const request = requestProduct(slug)
  request.catch(() => undefined)
  early = { slug, request }
}

export const fetchProduct = (slug: string, signal?: AbortSignal) => {
  const started = early?.slug === slug ? early.request : null
  early = null
  return started ?? requestProduct(slug, signal)
}

export const fetchSuggestions = (term: string, signal?: AbortSignal) =>
  api<{ data: SearchSuggestions }>('/products/suggest', { query: { q: term }, signal, cart: false })

export const fetchRecommendations = (slug: string, signal?: AbortSignal) =>
  api<ApiList<Product>>(`/products/${slug}/recommendations`, { signal, cart: false })

export const fetchPopular = (signal?: AbortSignal) => api<ApiList<Product>>('/products/popular', { signal, cart: false })
