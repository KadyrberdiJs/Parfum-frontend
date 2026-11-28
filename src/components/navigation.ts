import type { Messages } from '../i18n'
import type { Translated } from '../lib/types'
import type { Category, Collection } from '../lib/types'

export type NavItem = { label: string; to: string; highlight: boolean; match?: (path: string, search: URLSearchParams) => boolean }

// Like the reference site: highlighted entries first (collections and gifts), then the categories.
type Tr = <T extends Translated<'name'> & { name: string }>(item: T, field: 'name') => string

export function buildNav(categories: Category[], collections: Collection[], t: Messages, tr: Tr): NavItem[] {
  const featured: NavItem[] = collections.slice(0, 2).map((collection) => ({
    label: tr(collection, 'name'),
    to: `/shop?collection=${collection.slug}`,
    highlight: true,
    match: (path, search) => path === '/shop' && search.get('collection') === collection.slug,
  }))
  const gifts: NavItem = { label: t.nav.gifts, to: '/#gift', highlight: true }
  const byCategory: NavItem[] = categories.map((category) => ({
    label: tr(category, 'name'),
    to: `/shop?category=${category.slug}`,
    highlight: false,
    match: (path, search) => path === '/shop' && search.get('category') === category.slug,
  }))
  const all: NavItem = {
    label: t.nav.allFragrances,
    to: '/shop',
    highlight: false,
    match: (path, search) => path === '/shop' && !search.get('category') && !search.get('collection') && !search.get('saved'),
  }
  return [...featured, gifts, ...byCategory, all]
}
