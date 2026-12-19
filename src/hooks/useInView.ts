import { useEffect, useState } from 'react'

/**
 * Whether an element is on screen (or within `margin` of it).
 * Attach the returned `ref` to the element. Where IntersectionObserver does
 * not exist, the element is treated as always visible.
 */
export function useInView<T extends Element>(margin = '200px') {
  const supported = typeof IntersectionObserver !== 'undefined'
  const [node, setNode] = useState<T | null>(null)
  const [inView, setInView] = useState(!supported)

  useEffect(() => {
    if (!node || !supported) return
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1)
        if (entry) setInView(entry.isIntersecting)
      },
      { rootMargin: margin },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [node, margin, supported])

  return { ref: setNode, inView }
}
