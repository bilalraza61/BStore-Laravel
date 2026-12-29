import { useLocation } from 'react-router-dom'
import { usePageMeta } from '../../hooks/use-page-meta'
import { useSiteName } from '../site/use-site-name'
import { Catalog } from '../products/catalog'
import { Hero } from './hero'

export function HomePage() {
  const { pathname } = useLocation()
  const siteName = useSiteName()
  const home = pathname === '/'
  usePageMeta(
    home ? `${siteName} - electronics, home, fashion and more` : `All products | ${siteName}`,
    home
      ? `Shop electronics, home goods, fashion, beauty and sports gear at ${siteName}, with fast nationwide delivery and 7-day returns.`
      : `Browse all products at ${siteName}: phones, laptops, cameras, fashion, beauty, home and sports gear. Filter by category or brand and sort by price.`,
  )

  return (
    <>
      {/* The design has no visible page title; screen readers and crawlers still need one. */}
      {home ? <h1 className="sr-only">{siteName} online shop</h1> : null}
      {home ? <Hero /> : null}
      <Catalog hasTitle={!home} priorityCards={home ? 0 : 2} />
    </>
  )
}
