import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { en, type Messages } from './en'
import { ru } from './ru'
import { tk } from './tk'

// Storefront languages. Turkmen is the default; the visitor's choice is remembered on the device.
// Content typed into the admin (product names, descriptions, landing page texts) is shown as entered.
export type Locale = 'tk' | 'ru' | 'en'
export type { Messages }

export const LOCALES: { code: Locale; label: string; name: string }[] = [
  { code: 'tk', label: 'TM', name: 'Türkmençe' },
  { code: 'ru', label: 'RU', name: 'Русский' },
  { code: 'en', label: 'EN', name: 'English' },
]

const DICTIONARIES: Record<Locale, Messages> = { tk, ru, en }
const DEFAULT_LOCALE: Locale = 'tk'
const KEY = 'gladius.lang'

function isLocale(value: unknown): value is Locale {
  return value === 'tk' || value === 'ru' || value === 'en'
}

function storedLocale(): Locale {
  try {
    const value = localStorage.getItem(KEY)
    return isLocale(value) ? value : DEFAULT_LOCALE
  } catch {
    return DEFAULT_LOCALE
  }
}

let current: Locale = storedLocale()

// For code outside React (API requests and error fallbacks, the top-level error screen).
export function getMessages(): Messages {
  return DICTIONARIES[current]
}

export function getLocale(): Locale {
  return current
}

// Content from the API in the visitor's language: item.nameTk / item.nameRu, or the English item.name
// when that translation is empty.
export function localize<T extends object, K extends keyof T & string>(item: T, field: K, locale: Locale): T[K] {
  if (locale === 'en') return item[field]
  const value = (item as Record<string, unknown>)[`${field}${locale === 'tk' ? 'Tk' : 'Ru'}`]
  return (typeof value === 'string' && value.trim() ? value : item[field]) as T[K]
}

type Tr = <T extends object, K extends keyof T & string>(item: T, field: K) => T[K]
type I18nValue = { locale: Locale; setLocale: (locale: Locale) => void; t: Messages; tr: Tr }

const I18nContext = createContext<I18nValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(current)

  const setLocale = useCallback((next: Locale) => {
    current = next
    setLocaleState(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // Private mode: the choice lasts for this visit only.
    }
  }, [])

  useEffect(() => {
    document.documentElement.lang = locale
    // Pages that set their own title (a product) are left alone; only the site title is swapped.
    if (Object.values(DICTIONARIES).some((messages) => messages.meta.title === document.title)) document.title = DICTIONARIES[locale].meta.title
  }, [locale])

  // Keep open tabs in the same language.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === KEY && isLocale(event.newValue)) {
        current = event.newValue
        setLocaleState(event.newValue)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const value = useMemo(() => {
    const tr: Tr = (item, field) => localize(item, field, locale)
    return { locale, setLocale, t: DICTIONARIES[locale], tr }
  }, [locale, setLocale])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const value = useContext(I18nContext)
  if (!value) throw new Error('useI18n must be used inside I18nProvider')
  return value
}

export function LangSwitch({ className = '' }: { className?: string }) {
  const { locale, setLocale, t } = useI18n()
  return (
    <div className={`lang ${className}`} role="group" aria-label={t.lang.label}>
      {LOCALES.map((option) => (
        <button key={option.code} type="button" lang={option.code} className={option.code === locale ? 'on' : ''} aria-pressed={option.code === locale} aria-label={option.name} title={option.name} onClick={() => setLocale(option.code)}>
          {option.label}
        </button>
      ))}
    </div>
  )
}
