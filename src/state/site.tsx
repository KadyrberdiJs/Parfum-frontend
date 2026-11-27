import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../lib/api'
import type { Category, Collection, HomePage } from '../lib/types'

// Content that every page needs: the editable landing page (announcements, gift packages...),
// categories and collections for the menu.
type SiteValue = {
  home: HomePage | null
  homeError: boolean
  reloadHome: () => void
  categories: Category[]
  collections: Collection[]
}

const SiteContext = createContext<SiteValue | null>(null)

export function SiteProvider({ children }: { children: ReactNode }) {
  const [home, setHome] = useState<HomePage | null>(null)
  const [homeError, setHomeError] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const [collections, setCollections] = useState<Collection[]>([])
  const [homeVersion, setHomeVersion] = useState(0)

  const reloadHome = useCallback(() => {
    setHomeError(false)
    setHomeVersion((value) => value + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    api<HomePage>('/home', { signal: controller.signal })
      .then((data) => {
        setHome(data)
        setHomeError(false)
      })
      .catch(() => {
        if (!controller.signal.aborted) setHomeError(true)
      })
    return () => controller.abort()
  }, [homeVersion])

  useEffect(() => {
    const controller = new AbortController()
    api<Category[]>('/categories?limit=100', { signal: controller.signal })
      .then((list) => setCategories([...list].sort((a, b) => a.id - b.id)))
      .catch(() => !controller.signal.aborted && setCategories([]))
    api<Collection[]>('/collections', { signal: controller.signal })
      .then(setCollections)
      .catch(() => !controller.signal.aborted && setCollections([]))
    return () => controller.abort()
  }, [])

  const value = useMemo(() => ({ home, homeError, reloadHome, categories, collections }), [home, homeError, reloadHome, categories, collections])
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>
}

export function useSite() {
  const value = useContext(SiteContext)
  if (!value) throw new Error('useSite must be used inside SiteProvider')
  return value
}
