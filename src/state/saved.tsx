import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

// Saved fragrances are kept on the device, like a wishlist that needs no account.
const KEY = 'gladius.saved'

type SavedValue = { ids: number[]; has: (id: number) => boolean; toggle: (id: number) => void }

const SavedContext = createContext<SavedValue | null>(null)

function load(): number[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((id): id is number => Number.isInteger(id)) : []
  } catch {
    return []
  }
}

export function SavedProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<number[]>(load)

  const toggle = useCallback((id: number) => {
    setIds((current) => {
      const next = current.includes(id) ? current.filter((value) => value !== id) : [...current, id].slice(-100)
      localStorage.setItem(KEY, JSON.stringify(next))
      return next
    })
  }, [])

  const value = useMemo(() => ({ ids, has: (id: number) => ids.includes(id), toggle }), [ids, toggle])
  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>
}

export function useSaved() {
  const value = useContext(SavedContext)
  if (!value) throw new Error('useSaved must be used inside SavedProvider')
  return value
}
