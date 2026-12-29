import { useCallback, useState, type ReactNode } from 'react'
import { useIsPrerendered } from '../../lib/page-data'
import { imageSrcSet } from '../../features/products/images'

type RemoteImageProps = {
  src: string | string[]
  alt: string
  className?: string
  fallback?: ReactNode
  /** How wide the image is drawn, as a CSS `sizes` value, so the browser can pick a small file. */
  sizes?: string
  /**
   * For the main picture of a page: it is requested straight away and shown without
   * the fade, so it does not appear later than it has to. Everything else stays lazy.
   * 'if-visible' is for a picture some screen sizes hide: those do not download it.
   */
  priority?: boolean | 'if-visible'
  onLoaded?: () => void
}

type Candidate = { src: string; srcSet?: string }

export function RemoteImage({ src, ...rest }: RemoteImageProps) {
  const sources = Array.isArray(src) ? src : [src]
  return <ImageAttempt key={JSON.stringify(sources)} sources={sources} {...rest} />
}

function ImageAttempt({
  sources,
  alt,
  className,
  fallback = null,
  sizes,
  priority = false,
  onLoaded,
}: Omit<RemoteImageProps, 'src'> & { sources: string[] }) {
  const [attempt, setAttempt] = useState(0)
  // Pictures in the saved HTML are visible from the start, before React runs.
  const [loaded, setLoaded] = useState(useIsPrerendered())

  // A picture in the saved HTML can finish, or fail, before React is there to be told.
  const check = useCallback(
    (image: HTMLImageElement | null) => {
      if (!image?.complete || !image.currentSrc) return
      if (image.naturalWidth === 0) setAttempt((value) => value + 1)
      else {
        setLoaded(true)
        onLoaded?.()
      }
    },
    // Only when the element appears; later changes are reported by the events below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [attempt],
  )

  // A picture without its smaller copies falls back to the original before the next source.
  const candidates = sources.flatMap((src): Candidate[] => {
    const srcSet = sizes ? imageSrcSet(src) : undefined
    return srcSet ? [{ src, srcSet }, { src }] : [{ src }]
  })

  if (attempt >= candidates.length) return <>{fallback}</>
  const { src, srcSet } = candidates[attempt]

  return (
    <img
      key={attempt}
      ref={check}
      // Before src: Safari can start on the full-size file when srcset arrives second.
      sizes={srcSet ? sizes : undefined}
      srcSet={srcSet}
      src={src}
      alt={alt}
      loading={priority === true ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      referrerPolicy="no-referrer"
      // Fade in once decoded so a freshly-mounted grid (e.g. after a category switch)
      // doesn't "pop" images in. Relies on the caller's own `transition` utility for
      // the easing; the reserved aspect-square box prevents any layout shift meanwhile.
      className={`${className ?? ''} ${loaded || priority ? 'opacity-100' : 'opacity-0'}`}
      onLoad={() => {
        setLoaded(true)
        onLoaded?.()
      }}
      onError={() => setAttempt((value) => value + 1)}
    />
  )
}
