import { useCallback } from 'react'
import { useI18n, type Locale } from '../i18n'
import { ADMIN_TEXT } from './i18n-text'

// Admin panel text. The key is the English text itself: a('Orders'), a('Order #{id}', { id }).
// Plurals use {n|one|other} in English and {n|one|few|many} in Russian; Turkmen needs no plural forms.
// ADMIN_TEXT holds [Turkmen, Russian] for every key, so an untranslated key fails the build.
export type AdminKey = keyof typeof ADMIN_TEXT
export type AdminT = (key: AdminKey, vars?: Record<string, string | number>) => string

const RULES: Record<Locale, Intl.PluralRules> = {
  en: new Intl.PluralRules('en'),
  ru: new Intl.PluralRules('ru'),
  tk: new Intl.PluralRules('en'),
}
const FORM_INDEX: Record<string, number> = { one: 0, few: 1, many: 2, other: 1 }

export function formatAdmin(locale: Locale, key: AdminKey, vars: Record<string, string | number> = {}) {
  const template = locale === 'en' ? key : ADMIN_TEXT[key][locale === 'tk' ? 0 : 1]
  return template.replace(/\{(\w+)(?:\|([^}]*))?\}/g, (whole: string, name: string, forms?: string) => {
    const value = vars[name]
    if (value === undefined) return whole
    if (forms === undefined) return String(value)
    const options = forms.split('|')
    const rule = RULES[locale].select(Number(value))
    const index = locale === 'ru' ? (FORM_INDEX[rule] ?? 2) : rule === 'one' ? 0 : 1
    return options[Math.min(index, options.length - 1)]
  })
}

export function useT(): AdminT {
  const { locale } = useI18n()
  return useCallback((key, vars) => formatAdmin(locale, key, vars), [locale])
}
