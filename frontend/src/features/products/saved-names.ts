import type { ProductQuery } from './api'

export const PER_PAGE = 12

/** The list a visitor sees on / and /products before choosing any filter. */
export const FIRST_PRODUCTS: ProductQuery = { sort: 'newest', per_page: PER_PAGE, page: 1 }

/** Names under which a pre-rendered page keeps its API answers (see lib/page-data.ts). */
export const savedNames = {
  site: 'site',
  categories: 'categories',
  products: (query: ProductQuery) => `products:${JSON.stringify(query)}`,
  product: (slug: string) => `product:${slug}`,
}
