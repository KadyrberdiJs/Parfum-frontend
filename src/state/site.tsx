import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../lib/api'
import type { Category, Collection, HomePage } from '../lib/types'

// Content that every page needs: the editable landing page (announcements, gift packages...),
// categories and collections for the menu.
type SiteValue = {
  home: HomePage | null
  homeError: boolean
  categories: Category[]
  collections: Collection[]
}

const SiteContext = createContext<SiteValue | null>(null)

export function SiteProvider({ children }: { children: ReactNode }) {
  const [home, setHome] = useState<HomePage | null>(null)
  const [homeError, setHomeError] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const [collections, setCollections] = useState<Collection[]>([])

  useEffect(() => {
    api<HomePage>('/home')
      .then(setHome)
      .catch(() => setHomeError(true))
    api<Category[]>('/categories?limit=100')
      .then((list) => setCategories([...list].sort((a, b) => a.id - b.id)))
      .catch(() => setCategories([]))
    api<Collection[]>('/collections')
      .then(setCollections)
      .catch(() => setCollections([]))
  }, [])

  const value = useMemo(() => ({ home, homeError, categories, collections }), [home, homeError, categories, collections])
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>
}

export function useSite() {
  const value = useContext(SiteContext)
  if (!value) throw new Error('useSite must be used inside SiteProvider')
  return value
}
