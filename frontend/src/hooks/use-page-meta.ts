import { useEffect } from 'react'

const MAX_DESCRIPTION = 155

const trim = (text: string) => {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length <= MAX_DESCRIPTION ? clean : `${clean.slice(0, MAX_DESCRIPTION - 1).replace(/\s+\S*$/, '')}…`
}

/** For pages without their own; index.html holds the same two. */
const DEFAULTS = {
  title: 'BStore',
  description:
    'Shop electronics, home goods, fashion, beauty and sports gear at BStore, with fast nationwide delivery and 7-day returns.',
}

type Meta = typeof DEFAULTS

const apply = ({ title, description }: Meta) => {
  document.title = title
  const tag = document.querySelector<HTMLMetaElement>('meta[name="description"]')
  if (tag) tag.content = description
}

// Pre-rendering draws one page at a time and has no document, so it reads the values here.
let rendered: Meta = DEFAULTS
export const renderedMeta = () => {
  const meta = rendered
  rendered = DEFAULTS
  return meta
}

/** Sets the browser title and the description search engines can show. Pass undefined while loading. */
export function usePageMeta(title?: string, description?: string) {
  if (import.meta.env.SSR && title) {
    // eslint-disable-next-line react-hooks/globals
    rendered = { title, description: trim(description ?? DEFAULTS.description) }
  }
  useEffect(() => {
    if (!title) return
    apply({ title, description: trim(description ?? DEFAULTS.description) })
    return () => apply(DEFAULTS)
  }, [title, description])
}
