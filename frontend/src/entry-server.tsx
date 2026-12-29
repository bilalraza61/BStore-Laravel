/* eslint-disable react-refresh/only-export-components -- runs only during the build */
import { StrictMode } from 'react'
import { prerenderToNodeStream } from 'react-dom/static'
import { StaticRouter } from 'react-router-dom'
import { App } from './App'
import { loadCategories } from './features/categories/use-categories'
import { fetchProduct, fetchProducts } from './features/products/api'
import { FIRST_PRODUCTS, savedNames } from './features/products/saved-names'
import { api } from './lib/api/client'
import { setPageData, type PageData } from './lib/page-data'
import { renderedMeta } from './hooks/use-page-meta'

/** Used by scripts/prerender.mjs, never by the browser. */
export { ApiError } from './lib/api/client'

export async function loadShared() {
  const site = await api<{ data: { name: string } }>('/site', { cart: false })
  const products = await fetchProducts(FIRST_PRODUCTS)
  const categories = await loadCategories()
  return { site: site.data.name, products, categories }
}

type Shared = Awaited<ReturnType<typeof loadShared>>

export const listProducts = (page: number) => fetchProducts({ per_page: 100, page })

const sharedResponses = ({ site, categories }: Shared) => ({
  [savedNames.site]: site,
  [savedNames.categories]: categories,
})

export const listPage = (path: string, shared: Shared): PageData => ({
  path,
  responses: { ...sharedResponses(shared), [savedNames.products(FIRST_PRODUCTS)]: shared.products },
})

export const plainPage = (path: string, shared: Shared): PageData => ({ path, responses: sharedResponses(shared) })

export const productPage = async (slug: string, shared: Shared): Promise<PageData> => ({
  path: `/products/${encodeURIComponent(slug)}`,
  responses: { ...sharedResponses(shared), [savedNames.product(slug)]: await fetchProduct(slug) },
})

export async function render(data: PageData) {
  setPageData(data)
  let failure: unknown = null
  const { prelude } = await prerenderToNodeStream(
    <StrictMode>
      <StaticRouter location={data.path}>
        <App />
      </StaticRouter>
    </StrictMode>,
    { onError: (error) => { failure = error } },
  )
  let html = ''
  const text = new TextDecoder()
  for await (const chunk of prelude as unknown as AsyncIterable<Uint8Array | string>) {
    html += typeof chunk === 'string' ? chunk : text.decode(chunk, { stream: true })
  }
  if (failure) throw failure
  return { html, meta: renderedMeta() }
}
