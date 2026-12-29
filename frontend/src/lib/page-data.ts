import { useSyncExternalStore } from 'react'

/**
 * `npm run prerender` saves each public page as real HTML, together with the API answers
 * it was drawn from. React starts from those same answers in the browser, so what it
 * draws first matches the HTML, and then asks the API again for the current values.
 */
export type PageData = { path: string; responses: Record<string, unknown> }

let responses: PageData['responses'] = {}

export const setPageData = (data: PageData | null) => {
  responses = data?.responses ?? {}
}

export const savedResponse = <T>(name: string | undefined): T | null =>
  name === undefined ? null : ((responses[name] as T | undefined) ?? null)

/** The data saved in this document, or null when it belongs to another address. */
export function readPageData(): PageData | null {
  const saved = document.getElementById('page-data')?.textContent
  if (!saved || window.location.search) return null
  const data = JSON.parse(saved) as PageData
  return data.path === (window.location.pathname.replace(/\/+$/, '') || '/') ? data : null
}

const never = () => () => undefined

/**
 * True while drawing the saved HTML and while React takes it over, then false. Anything
 * only this browser knows (its storage, its address) has to wait until it is false.
 */
export const useIsPrerendered = () => useSyncExternalStore(never, () => false, () => true)
