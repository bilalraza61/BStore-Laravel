import { BASE_URL, siteOrigin } from '../../lib/api/client'
import type { ProductImage } from '../../types/api'

/**
 * Product artwork lives in one place: the backend's public folder, which is where
 * the admin panel writes uploads and where the API serves them from.
 *
 * Resolved per call rather than once at module scope so a relative BASE_URL still
 * works - in that deployment the SPA and the API share an origin, so the current
 * origin is already the right answer.
 */
const mediaOrigin = () => new URL(BASE_URL, siteOrigin()).origin

/** The backend's address for a picture, with its version so a replaced file is fetched again. */
export const productImageUrl = (image: ProductImage) =>
  image.version ? `${image.path}?v=${image.version}` : image.path

/** Widths of the smaller copies the backend keeps in products/sizes/<width>/ (CommittedImage::WIDTHS). */
const COPY_WIDTHS = [320, 400, 480, 640, 960]

/** srcset for a picture in the backend's products folder, or undefined for any other address. */
export const imageSrcSet = (src: string): string | undefined => {
  let url: URL
  try {
    url = new URL(src)
  } catch {
    return undefined
  }
  const file = /^\/products\/([^/]+\.webp)$/.exec(url.pathname)?.[1]
  if (!file || url.origin !== mediaOrigin()) return undefined
  return [
    ...COPY_WIDTHS.map((width) => `${url.origin}/products/sizes/${width}/${file}${url.search} ${width}w`),
    // Uploads are stored at up to 1400 pixels (CommittedImage::MAX_EDGE).
    `${src} 1400w`,
  ].join(', ')
}

/** Set by vite.config.ts: changes when a picture in the backend's folder does. */
declare const __PICTURES_VERSION__: string

export const imagePath = (key: ProductImageKey) =>
  `${mediaOrigin()}/products/${key}.webp${__PICTURES_VERSION__ ? `?v=${__PICTURES_VERSION__}` : ''}`

export type ProductImageKey =
  | 'iphone'
  | 'android-phone'
  | 'headphones-max'
  | 'earbuds'
  | 'smartwatch'
  | 'power-bank'
  | 'laptop-pro'
  | 'laptop-dual'
  | 'laptop-ultra'
  | 'laptop-flip'
  | 'tablet-mini'
  | 'tablet-pen'
  | 'blender'
  | 'microwave'
  | 'table-lamp'
  | 'sofa'
  | 'office-chair'
  | 'plant-pot'
  | 'plaid-shirt'
  | 'linen-coat-beige'
  | 'linen-coat-white'
  | 'linen-coat-olive'
  | 'sneakers'
  | 'high-top'
  | 'handbag'
  | 'sunglasses'
  | 'leather-watch'
  | 'perfume'
  | 'perfume-noir'
  | 'lipstick'
  | 'eyeshadow'
  | 'body-lotion'
  | 'body-wash'
  | 'basketball'
  | 'tennis-racket'
  | 'football'
  | 'volleyball'
  | 'baseball-glove'
  | 'cricket-bat'
  | 'instant-cam'
  | 'action-4k'
  | 'd850'

const CATEGORY_POOL: Record<string, ProductImageKey[]> = {
  mobile: ['iphone', 'android-phone', 'headphones-max', 'earbuds', 'smartwatch', 'power-bank'],
  laptop: ['laptop-pro', 'laptop-dual', 'laptop-ultra', 'laptop-flip', 'tablet-mini', 'tablet-pen'],
  home: ['sofa', 'blender', 'microwave', 'table-lamp', 'office-chair', 'plant-pot'],
  fashion: ['handbag', 'sneakers', 'high-top', 'plaid-shirt', 'linen-coat-beige', 'sunglasses', 'leather-watch'],
  beauty: ['perfume', 'perfume-noir', 'lipstick', 'eyeshadow', 'body-lotion', 'body-wash'],
  sport: ['basketball', 'tennis-racket', 'football', 'volleyball', 'baseball-glove', 'cricket-bat'],
}

export const CATEGORY_COVER: Record<string, ProductImageKey> = {
  mobile: 'iphone',
  laptop: 'laptop-pro',
  home: 'sofa',
  fashion: 'handbag',
  beauty: 'perfume',
  sport: 'basketball',
}

/** Ordered from the most specific phrase to the broadest; the first hit wins. */
const KEYWORDS: Array<[string[], ProductImageKey]> = [
  [['earbud', 'airpod', 'handsfree'], 'earbuds'],
  [['headphone', 'headset', 'over-ear'], 'headphones-max'],
  [['smartwatch', 'smart watch', 'fitness tracker'], 'smartwatch'],
  [['power bank', 'powerbank', 'charger'], 'power-bank'],
  [['iphone'], 'iphone'],
  [['pen tablet', 'stylus'], 'tablet-pen'],
  [['tablet', 'ipad'], 'tablet-mini'],
  [['laptop', 'macbook', 'notebook'], 'laptop-pro'],
  [['smartphone', 'phone', 'mobile'], 'android-phone'],
  [['blender', 'juicer', 'mixer'], 'blender'],
  [['microwave', 'stove', 'oven'], 'microwave'],
  [['lamp', 'lighting', 'abajour'], 'table-lamp'],
  [['sofa', 'couch', 'sectional'], 'sofa'],
  [['chair', 'armchair'], 'office-chair'],
  [['plant', 'planter', 'pot'], 'plant-pot'],
  [['linen', 'coat'], 'linen-coat-beige'],
  [['plaid', 'shirt'], 'plaid-shirt'],
  [['high top', 'high-top'], 'high-top'],
  [['sneaker', 'shoe', 'trainer'], 'sneakers'],
  [['handbag', 'bag', 'purse'], 'handbag'],
  [['sunglass', 'glasses'], 'sunglasses'],
  [['watch', 'chronograph'], 'leather-watch'],
  [['perfume', 'cologne', 'fragrance', 'eau de'], 'perfume'],
  [['lipstick', 'lip'], 'lipstick'],
  [['eyeshadow', 'palette', 'shadow'], 'eyeshadow'],
  [['lotion', 'moisturizer'], 'body-lotion'],
  [['body wash', 'shower gel', 'wash'], 'body-wash'],
  [['basketball'], 'basketball'],
  [['racket', 'tennis'], 'tennis-racket'],
  [['football', 'soccer'], 'football'],
  [['volleyball'], 'volleyball'],
  [['baseball'], 'baseball-glove'],
  [['cricket'], 'cricket-bat'],
]

const matchKeyword = (name: string): ProductImageKey | null => {
  const haystack = name.toLowerCase()
  const hit = KEYWORDS.find(([words]) => words.some((word) => haystack.includes(word)))
  return hit ? hit[1] : null
}

export const productImageSources = (name: string, category: string, id: number): string[] => {
  const sources: string[] = []
  const byName = matchKeyword(name)
  if (byName) sources.push(imagePath(byName))
  const pool = CATEGORY_POOL[category]
  if (pool) sources.push(imagePath(pool[Math.abs(id) % pool.length]))
  return sources
}

export const categoryImageSources = (category: string): string[] =>
  CATEGORY_COVER[category] ? [imagePath(CATEGORY_COVER[category])] : []
