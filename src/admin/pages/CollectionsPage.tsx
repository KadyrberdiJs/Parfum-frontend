import { useState } from 'react'
import { RefillBottle } from '../../components/RefillBottle'
import { api, ApiError } from '../../lib/api'
import type { AdminCollection, AdminProduct } from '../types'
import { Badge, Button, Card, EmptyState, errorText, ErrorNote, Field, IconButton, Input, Loading, Modal, PageHeader, slugify, Textarea, Toggle, useApi, useUi } from '../ui'

type Draft = { id?: number; name: string; slug: string; description: string; isActive: boolean; productIds: number[] }

export function CollectionsPage() {
  const collections = useApi<AdminCollection[]>('/collections/manage')
  const products = useApi<AdminProduct[]>('/products/manage?limit=100')
  const { toast, confirm } = useUi()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [slugTouched, setSlugTouched] = useState(false)
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)

  const byId = new Map((products.data ?? []).map((product) => [product.id, product]))

  const open = (collection?: AdminCollection) => {
    setSearch('')
    setSlugTouched(!!collection)
    setDraft(
      collection
        ? { id: collection.id, name: collection.name, slug: collection.slug, description: collection.description ?? '', isActive: collection.isActive, productIds: (collection.products ?? []).map((link) => link.productId) }
        : { name: '', slug: '', description: '', isActive: true, productIds: [] },
    )
  }

  const save = async () => {
    if (!draft) return
    if (draft.name.trim().length < 2 || !draft.slug) return toast('Enter a name and web address.', 'error')
    setSaving(true)
    try {
      const body = { name: draft.name.trim(), slug: draft.slug, description: draft.description.trim() || (draft.id ? null : undefined), isActive: draft.isActive }
      const saved = await api<AdminCollection>(draft.id ? `/collections/${draft.id}` : '/collections', { method: draft.id ? 'PATCH' : 'POST', body })
      await api(`/collections/${saved.id}/products`, { method: 'PUT', body: { productIds: draft.productIds } })
      toast('Collection saved.')
      setDraft(null)
      collections.reload()
    } catch (caught) {
      toast(caught instanceof ApiError && caught.status === 409 ? 'That web address is already used.' : errorText(caught), 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (collection: AdminCollection) => {
    if (!(await confirm({ title: `Delete ${collection.name}?`, message: 'The products stay in the shop. Landing-page sections that show this collection will show nothing until you pick another.', confirmLabel: 'Delete', danger: true }))) return
    try {
      await api(`/collections/${collection.id}`, { method: 'DELETE' })
      toast('Collection deleted.')
      collections.reload()
    } catch (caught) {
      toast(errorText(caught), 'error')
    }
  }

  const move = (index: number, delta: number) => {
    if (!draft) return
    const ids = [...draft.productIds]
    const [moved] = ids.splice(index, 1)
    ids.splice(index + delta, 0, moved)
    setDraft({ ...draft, productIds: ids })
  }

  const term = search.trim().toLowerCase()
  const available = (products.data ?? []).filter((product) => !draft?.productIds.includes(product.id) && (!term || `${product.name} ${product.brand ?? ''}`.toLowerCase().includes(term)))

  return (
    <>
      <PageHeader title="Collections" description="Hand-picked groups such as “Perfumes for Winter” or “Bestsellers”. A product can be in several collections; use them in the menu, the shop filter and the landing page." actions={<Button variant="primary" icon="plus" onClick={() => open()}>New collection</Button>} />
      {collections.error && <ErrorNote message={collections.error} onRetry={collections.reload} />}
      {collections.loading && !collections.data && <Loading />}
      {collections.data && (
        <Card padded={false}>
          {collections.data.length === 0 ? (
            <EmptyState title="No collections yet" description="Create “Perfumes for Winter” and choose the fragrances that belong to it." action={<Button variant="primary" onClick={() => open()}>New collection</Button>} />
          ) : (
            <ul className="divide-y divide-stone-100">
              {collections.data.map((collection) => (
                <li key={collection.id} className="flex items-center gap-2 px-4 py-3 sm:gap-3 sm:px-5">
                  <button className="min-w-0 flex-1 text-left" onClick={() => open(collection)}>
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium text-stone-900">{collection.name}</span>
                      {!collection.isActive && <Badge>Hidden</Badge>}
                    </span>
                    <span className="block truncate text-xs text-stone-500">
                      {collection._count.products} product{collection._count.products === 1 ? '' : 's'} · /shop?collection={collection.slug}
                    </span>
                  </button>
                  <div className="flex flex-none items-center">
                    <IconButton label={`Edit ${collection.name}`} icon="edit" onClick={() => open(collection)} />
                    <IconButton label={`Delete ${collection.name}`} icon="trash" onClick={() => void remove(collection)} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <Modal
        open={!!draft}
        wide
        title={draft?.id ? 'Edit collection' : 'New collection'}
        onClose={() => setDraft(null)}
        footer={
          <>
            <Button onClick={() => setDraft(null)}>Cancel</Button>
            <Button variant="primary" loading={saving} onClick={() => void save()}>
              Save collection
            </Button>
          </>
        }
      >
        {draft && (
          <div className="flex flex-col gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" htmlFor="col-name">
                <Input id="col-name" autoFocus value={draft.name} placeholder="Perfumes for Winter" onChange={(event) => setDraft({ ...draft, name: event.target.value, slug: slugTouched ? draft.slug : slugify(event.target.value) })} />
              </Field>
              <Field label="Web address" htmlFor="col-slug" hint={`/shop?collection=${draft.slug || 'perfumes-for-winter'}`}>
                <Input id="col-slug" value={draft.slug} onChange={(event) => {
                  setSlugTouched(true)
                  setDraft({ ...draft, slug: slugify(event.target.value) })
                }} />
              </Field>
              <Field label="Description" htmlFor="col-desc" className="sm:col-span-2" hint="Shown at the top of the shop page for this collection.">
                <Textarea id="col-desc" maxLength={500} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
              </Field>
              <Toggle checked={draft.isActive} onChange={(isActive) => setDraft({ ...draft, isActive })} label="Visible on the website" />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="mb-2 text-[13px] font-medium text-stone-700">In this collection ({draft.productIds.length}) — shown in this order</p>
                <ul className="max-h-56 divide-y divide-stone-100 overflow-y-auto overscroll-contain rounded-lg border border-stone-200 md:max-h-80 sm:rounded-md">
                  {draft.productIds.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-stone-500">Add fragrances from the list.</li>}
                  {draft.productIds.map((id, index) => {
                    const product = byId.get(id)
                    return (
                      <li key={id} className="flex items-center gap-2 px-2.5 py-2 sm:px-2 sm:py-1.5">
                        <ProductThumb product={product} />
                        <span className="min-w-0 flex-1 truncate text-[13px]">{product?.name ?? `#${id}`}</span>
                        <IconButton label="Move up" icon="up" disabled={index === 0} onClick={() => move(index, -1)} />
                        <IconButton label="Move down" icon="down" disabled={index === draft.productIds.length - 1} onClick={() => move(index, 1)} />
                        <IconButton label="Remove from collection" icon="close" onClick={() => setDraft({ ...draft, productIds: draft.productIds.filter((value) => value !== id) })} />
                      </li>
                    )
                  })}
                </ul>
              </div>
              <div>
                <Input type="search" placeholder="Find a fragrance to add" value={search} onChange={(event) => setSearch(event.target.value)} className="mb-2" aria-label="Find a fragrance" />
                <ul className="max-h-52 divide-y divide-stone-100 overflow-y-auto overscroll-contain rounded-lg border border-stone-200 md:max-h-[17.5rem] sm:rounded-md">
                  {!products.data && <li className="px-3 py-6 text-center text-[13px] text-stone-500">Loading…</li>}
                  {available.map((product) => (
                    <li key={product.id}>
                      <button className="flex w-full items-center gap-2 px-2.5 py-2 text-left hover:bg-stone-50 active:bg-stone-50 sm:px-2 sm:py-1.5" onClick={() => setDraft({ ...draft, productIds: [...draft.productIds, product.id] })}>
                        <ProductThumb product={product} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px]">{product.name}</span>
                          <span className="block truncate text-xs text-stone-500">{product.brand}</span>
                        </span>
                        <span className="shrink-0 rounded-md bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">Add</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}

function ProductThumb({ product }: { product?: AdminProduct }) {
  return (
    <span className="flex h-9 w-7 flex-none items-center justify-center overflow-hidden rounded bg-stone-100">
      {product?.images[0] ? <img src={product.images[0].url} alt="" className="h-full w-full object-cover" /> : <RefillBottle className="h-8 w-6" />}
    </span>
  )
}
