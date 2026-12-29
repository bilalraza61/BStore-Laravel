/** The public pages with their own code file, so a visit can ask for the right one early. */
export const pages = {
  product: () => import('./features/products/product-detail-page'),
  about: () => import('./features/site/about-page'),
  contact: () => import('./features/site/contact-page'),
}

export const productSlug = (path: string) => /^\/products\/([^/]+)\/?$/.exec(path)?.[1] ?? null

export async function loadPageCode(path: string) {
  if (productSlug(path)) await pages.product()
  else if (/^\/about-us\/?$/.test(path)) await pages.about()
  else if (/^\/contacts\/?$/.test(path)) await pages.contact()
}
