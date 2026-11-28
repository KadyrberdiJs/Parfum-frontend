import { useEffect, type RefObject } from 'react'

// The observer is recreated after every load, so it keeps loading while the list end stays on screen,
// e.g. when a short page does not fill the screen.
export function useLoadOnScroll(listEnd: RefObject<HTMLElement | null>, canLoad: boolean, loadNext: () => void) {
  useEffect(() => {
    const element = listEnd.current
    if (!element || !canLoad) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadNext()
      },
      { rootMargin: '400px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [listEnd, canLoad, loadNext])
}
