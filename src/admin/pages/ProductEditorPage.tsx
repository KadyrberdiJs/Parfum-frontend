import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { api, apiUpload } from '../../lib/api'
import { bottleName } from '../../lib/format'
import type { Image } from '../../lib/types'
import { Link, useRouter } from '../../lib/router'
import { shortDate, tmt } from '../format'
import type { AdminCategory, AdminProduct, Shop, StockMovement } from '../types'
import { Badge, Button, Card, errorText, ErrorNote, Field, IconButton, Input, Loading, PageHeader, Select, Spinner, Textarea, Toggle, slugify, useApi, useUi } from '../ui'

type SizeRow = { key: string; id?: number; ml: string; price: string }
const STANDARD_SIZES = [10, 20, 30, 50]
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
let rowKey = 0
const newRow = (ml: number | string, price = '', id?: number): SizeRow => ({ key: `r${rowKey++}`, id, ml: String(ml), price })

function flattenCategories(list: AdminCategory[]): AdminCategory[] {
  return list.flatMap((category) => [category, ...(category.children ?? []).map((child) => ({ ...child, name: `${category.name} › ${child.name}` }))])
}

export function ProductEditorPage({ productId }: { productId: number | null }) {
  const isNew = productId === null
  const { navigate } = useRouter()
  const { toast, confirm } = useUi()
  const product = useApi<AdminProduct>(isNew ? null : `/products/manage/${productId}`)
  const categories = useApi<AdminCategory[]>('/categories?limit=100')
  const shops = useApi<Shop[]>('/shops/manage')

  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [brand, setBrand] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [shopId, setShopId] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [sizes, setSizes] = useState<SizeRow[]>(() => STANDARD_SIZES.map((ml) => newRow(ml)))
  const [perMl, setPerMl] = useState('')
  const [initialStock, setInitialStock] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  // Fill the form once the product arrives.
  useEffect(() => {
    const loaded = product.data
    if (!loaded) return
    setName(loaded.name)
    setSlug(loaded.slug)
    setSlugTouched(true)
    setBrand(loaded.brand ?? '')
    setDescription(loaded.description ?? '')
    setCategoryId(String(loaded.categoryId))
    setShopId(String(loaded.shopId))
    setIsActive(loaded.isActive)
    setSizes([...loaded.variants].sort((a, b) => a.ml - b.ml).map((variant) => newRow(variant.ml, String(Number(variant.price)), variant.id)))
  }, [product.data])

  useEffect(() => {
    if (isNew && shops.data?.length === 1 && !shopId) setShopId(String(shops.data[0].id))
  }, [isNew, shops.data, shopId])

  const categoryOptions = flattenCategories(categories.data ?? [])

  const applyPerMl = () => {
    const value = Number(perMl)
    if (!(value > 0)) return toast('Enter a price per ml first.', 'error')
    setSizes((rows) => rows.map((row) => (Number(row.ml) > 0 ? { ...row, price: String(Math.round(value * Number(row.ml) * 100) / 100) } : row)))
  }

  const validate = () => {
    const found: Record<string, string> = {}
    if (name.trim().length < 2) found.name = 'Enter the fragrance name.'
    if (!SLUG.test(slug)) found.slug = 'Lowercase letters, numbers and hyphens only.'
    if (!categoryId) found.categoryId = 'Choose a category.'
    if (!shopId) found.shopId = 'Choose the shop that sells it.'
    if (sizes.length === 0) found.sizes = 'Add at least one size.'
    const seen = new Set<number>()
    for (const row of sizes) {
      const ml = Number(row.ml)
      if (!Number.isInteger(ml) || ml <= 0) found.sizes = 'Each size needs a whole number of ml.'
      else if (seen.has(ml)) found.sizes = `${ml} ml is listed twice.`
      else if (!(Number(row.price) > 0)) found.sizes = `Set a price for ${ml} ml.`
      seen.add(ml)
    }
    if (isNew && initialStock && !(Number.isInteger(Number(initialStock)) && Number(initialStock) >= 0)) found.initialStock = 'Whole millilitres, 0 or more.'
    setErrors(found)
    return Object.keys(found).length === 0
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!validate()) return toast('Please check the highlighted fields.', 'error')
    setSaving(true)
    const base = {
      name: name.trim(),
      slug,
      // On edit, null clears a field; on create it is simply left out.
      brand: brand.trim() || (isNew ? undefined : null),
      description: description.trim() || (isNew ? undefined : null),
      categoryId: Number(categoryId),
      isActive,
    }
    try {
      if (isNew) {
        const created = await api<AdminProduct>('/products', {
          method: 'POST',
          body: { ...base, shopId: Number(shopId), stockMl: initialStock ? Number(initialStock) : 0, variants: sizes.map((row) => ({ ml: Number(row.ml), price: Number(row.price) })) },
        })
        toast('Product created. Now add a photo of the original bottle.')
        navigate(`/admin/products/${created.id}`, { replace: true })
      } else {
        const existing = product.data!.variants
        const kept = sizes.filter((row) => row.id)
        const variants = {
          create: sizes.filter((row) => !row.id).map((row) => ({ ml: Number(row.ml), price: Number(row.price) })),
          update: kept
            .filter((row) => {
              const before = existing.find((variant) => variant.id === row.id)
              return before && (before.ml !== Number(row.ml) || Number(before.price) !== Number(row.price))
            })
            .map((row) => ({ id: row.id!, ml: Number(row.ml), price: Number(row.price) })),
          delete: existing.filter((variant) => !kept.some((row) => row.id === variant.id)).map((variant) => variant.id),
        }
        const updated = await api<AdminProduct>(`/products/${productId}`, { method: 'PATCH', body: { ...base, variants } })
        product.setData((current) => (current ? { ...current, ...updated } : updated))
        toast('Changes saved.')
      }
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    const ok = await confirm({
      title: `Delete ${name}?`,
      message: 'A product that has stock history or orders is hidden from the shop instead of deleted, so your records stay complete.',
      confirmLabel: 'Delete product',
      danger: true,
    })
    if (!ok) return
    try {
      await api(`/products/${productId}`, { method: 'DELETE' })
      toast('Product removed from the shop.')
      navigate('/admin/products')
    } catch (caught) {
      toast(errorText(caught), 'error')
    }
  }

  if (product.error) return <ErrorNote message={product.error} onRetry={product.reload} />
  if (!isNew && !product.data) return <Loading />

  return (
    <form onSubmit={save} noValidate>
      <PageHeader
        back={
          <Link to="/admin/products" className="mb-2 inline-flex items-center gap-1 text-[13px] text-stone-500 hover:text-stone-900">
            <Icon name="left" size={14} /> Products
          </Link>
        }
        title={isNew ? 'New product' : name || 'Product'}
        description={isNew ? 'Name, sizes and prices first — photos and stock can be added right after.' : undefined}
        actions={
          <>
            {!isNew && product.data?.isActive && (
              <a href={`/products/${product.data.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-md px-3 text-sm text-stone-600 hover:bg-stone-100">
                <Icon name="external" size={16} /> View in shop
              </a>
            )}
            <Button type="submit" variant="primary" loading={saving}>
              {isNew ? 'Create product' : 'Save changes'}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card title="Details">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Fragrance name" htmlFor="p-name" error={errors.name}>
                <Input id="p-name" value={name} placeholder="Oud Wood" onChange={(event) => {
                  setName(event.target.value)
                  if (!slugTouched) setSlug(slugify(event.target.value))
                }} />
              </Field>
              <Field label="House / brand" htmlFor="p-brand" hint="Shown under the name, e.g. Tom Ford.">
                <Input id="p-brand" value={brand} placeholder="Tom Ford" onChange={(event) => setBrand(event.target.value)} />
              </Field>
              <Field label="Web address" htmlFor="p-slug" error={errors.slug} hint={`gladius…/products/${slug || 'oud-wood'}`}>
                <Input id="p-slug" value={slug} onChange={(event) => {
                  setSlugTouched(true)
                  setSlug(slugify(event.target.value))
                }} />
              </Field>
              <Field label="Category" htmlFor="p-cat" error={errors.categoryId}>
                <Select id="p-cat" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
                  <option value="">Choose…</option>
                  {categoryOptions.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </Select>
              </Field>
              {isNew && (shops.data?.length ?? 0) > 1 && (
                <Field label="Shop" htmlFor="p-shop" error={errors.shopId}>
                  <Select id="p-shop" value={shopId} onChange={(event) => setShopId(event.target.value)}>
                    <option value="">Choose…</option>
                    {shops.data!.map((shop) => (
                      <option key={shop.id} value={shop.id}>
                        {shop.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              <Field label="Description" htmlFor="p-desc" className="sm:col-span-2" hint={`${description.length} / 500 · Mention the notes: top, heart and base.`}>
                <Textarea id="p-desc" maxLength={500} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} />
              </Field>
            </div>
            {isNew && shops.data?.length === 0 && <p className="mt-4 text-sm text-red-700">Your account has no shop yet, so products cannot be created.</p>}
          </Card>

          <Card title="Sizes and prices" description="Every size has its own price. The shop shows the price per ml from the smallest size.">
            <div className="mb-4 flex flex-wrap items-end gap-2 rounded-md bg-stone-50 p-3">
              <Field label="Quick fill: price per ml (TMT)" htmlFor="p-perml" className="w-56">
                <Input id="p-perml" type="number" min="0" step="0.01" inputMode="decimal" value={perMl} placeholder="12" onChange={(event) => setPerMl(event.target.value)} />
              </Field>
              <Button type="button" onClick={applyPerMl}>
                Fill all prices
              </Button>
            </div>
            <div className="overflow-hidden rounded-md border border-stone-200">
              <table className="w-full text-left">
                <thead className="bg-stone-50 text-xs text-stone-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">Size (ml)</th>
                    <th className="px-3 py-2 font-medium">Bottle</th>
                    <th className="px-3 py-2 font-medium">Price (TMT)</th>
                    <th className="px-3 py-2 font-medium">Per ml</th>
                    <th className="w-10 px-3 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {sizes.map((row) => {
                    const ml = Number(row.ml)
                    const price = Number(row.price)
                    return (
                      <tr key={row.key}>
                        <td className="px-3 py-2">
                          <Input aria-label="Size in ml" type="number" min="1" step="1" value={row.ml} className="h-9 w-24" onChange={(event) => setSizes((rows) => rows.map((item) => (item.key === row.key ? { ...item, ml: event.target.value } : item)))} />
                        </td>
                        <td className="px-3 py-2 text-[13px] text-stone-500">{ml > 0 ? bottleName(ml) : '—'}</td>
                        <td className="px-3 py-2">
                          <Input aria-label={`Price for ${row.ml} ml`} type="number" min="0" step="0.01" inputMode="decimal" value={row.price} className="h-9 w-32" onChange={(event) => setSizes((rows) => rows.map((item) => (item.key === row.key ? { ...item, price: event.target.value } : item)))} />
                        </td>
                        <td className="px-3 py-2 text-[13px] text-stone-500">{ml > 0 && price > 0 ? tmt(Math.round((price / ml) * 100) / 100) : '—'}</td>
                        <td className="px-3 py-2">
                          <IconButton type="button" label={`Remove ${row.ml} ml`} icon="trash" onClick={() => setSizes((rows) => rows.filter((item) => item.key !== row.key))} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {errors.sizes && <p className="mt-2 text-xs text-red-700">{errors.sizes}</p>}
            <Button type="button" size="sm" variant="ghost" icon="plus" className="mt-3" onClick={() => setSizes((rows) => [...rows, newRow('')])}>
              Add size
            </Button>
          </Card>

          {!isNew && productId !== null && <ImagesCard productId={productId} images={product.data!.images} onChange={(images) => product.setData((current) => (current ? { ...current, images } : current))} />}
        </div>

        <div className="flex flex-col gap-6">
          <Card title="Visibility">
            <Toggle checked={isActive} onChange={setIsActive} label="On sale in the shop" description="Hidden products keep their data and orders." />
          </Card>
          {isNew ? (
            <Card title="Starting stock">
              <Field label="Millilitres in stock" htmlFor="p-stock" error={errors.initialStock} hint="How much perfume you have to refill from. Leave empty for 0.">
                <Input id="p-stock" type="number" min="0" step="1" value={initialStock} onChange={(event) => setInitialStock(event.target.value)} />
              </Field>
            </Card>
          ) : (
            <StockCard productId={productId!} stockMl={product.data!.stockMl} onChange={(stockMl) => product.setData((current) => (current ? { ...current, stockMl } : current))} />
          )}
          {!isNew && (
            <Card title="Delete">
              <p className="mb-3 text-[13px] text-stone-500">Products with history are hidden instead of deleted.</p>
              <Button type="button" variant="danger" icon="trash" onClick={() => void remove()}>
                Delete product
              </Button>
            </Card>
          )}
        </div>
      </div>
    </form>
  )
}

function ImagesCard({ productId, images, onChange }: { productId: number; images: Image[]; onChange: (images: Image[]) => void }) {
  const { toast, confirm } = useUi()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const run = async (task: () => Promise<Image[]>, done?: string) => {
    setBusy(true)
    try {
      onChange(await task())
      if (done) toast(done)
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(false)
    }
  }

  const upload = (files: FileList | null) => {
    if (!files?.length) return
    const form = new FormData()
    for (const file of Array.from(files)) form.append('images', file)
    void run(() => apiUpload<Image[]>(`/products/${productId}/images`, form, 'POST'), files.length > 1 ? 'Photos added.' : 'Photo added.')
  }
  const move = (index: number, delta: number) => {
    const ids = images.map((image) => image.id)
    const [moved] = ids.splice(index, 1)
    ids.splice(index + delta, 0, moved)
    void run(() => api<Image[]>(`/products/${productId}/images/order`, { method: 'PATCH', body: { imageIds: ids } }))
  }
  const remove = async (image: Image) => {
    if (!(await confirm({ title: 'Remove this photo?', message: 'It is deleted from the shop.', confirmLabel: 'Remove', danger: true }))) return
    void run(() => api<Image[]>(`/products/${productId}/images/${image.id}`, { method: 'DELETE' }), 'Photo removed.')
  }

  return (
    <Card
      title="Photos"
      description="The first photo is the main picture — show the original bottle. The second appears when a customer hovers."
      actions={
        <Button type="button" size="sm" icon="plus" loading={busy} onClick={() => input.current?.click()}>
          Add photos
        </Button>
      }
    >
      {images.length === 0 ? (
        <button type="button" onClick={() => input.current?.click()} className="flex w-full flex-col items-center gap-1 rounded-md border border-dashed border-stone-300 py-10 text-sm text-stone-500 hover:bg-stone-50">
          <Icon name="plus" />
          Add a photo of the original bottle
          <span className="text-xs">JPEG, PNG, WebP or AVIF, up to 10 MB each</span>
        </button>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((image, index) => (
            <li key={image.id} className="group relative">
              <div className="relative aspect-[5/7] overflow-hidden rounded-md border border-stone-200 bg-stone-100">
                <img src={image.url} alt="" className="h-full w-full object-cover" />
                {index === 0 && <span className="absolute left-1.5 top-1.5"><Badge tone="brand">Main</Badge></span>}
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="flex">
                  <IconButton type="button" label="Move earlier" icon="left" disabled={busy || index === 0} onClick={() => move(index, -1)} />
                  <IconButton type="button" label="Move later" icon="right" disabled={busy || index === images.length - 1} onClick={() => move(index, 1)} />
                </span>
                <IconButton type="button" label="Remove photo" icon="trash" disabled={busy} onClick={() => void remove(image)} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" className="hidden" onChange={(event) => {
        upload(event.target.files)
        event.target.value = ''
      }} />
    </Card>
  )
}

const MOVEMENTS = {
  REFILL: { label: 'Refill — new stock arrived', sign: 1 },
  RETURN: { label: 'Return — perfume came back', sign: 1 },
  SPILLAGE: { label: 'Spillage — perfume lost', sign: -1 },
  CORRECTION_ADD: { label: 'Correction — add', sign: 1 },
  CORRECTION_REMOVE: { label: 'Correction — remove', sign: -1 },
} as const

const MOVEMENT_LABEL: Record<StockMovement['type'], string> = { REFILL: 'Refill', SALE: 'Sale', RETURN: 'Return', SPILLAGE: 'Spillage', CORRECTION: 'Correction' }

function StockCard({ productId, stockMl, onChange }: { productId: number; stockMl: number; onChange: (stockMl: number) => void }) {
  const { toast } = useUi()
  const history = useApi<StockMovement[]>(`/products/${productId}/stock-movements?limit=8`)
  const [kind, setKind] = useState<keyof typeof MOVEMENTS>('REFILL')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    const ml = Number(amount)
    if (!Number.isInteger(ml) || ml <= 0) return toast('Enter whole millilitres.', 'error')
    if (!note.trim()) return toast('Add a short note so the history stays clear.', 'error')
    setBusy(true)
    try {
      const movement = await api<StockMovement>(`/products/${productId}/stock-movements`, {
        method: 'POST',
        body: { type: kind.startsWith('CORRECTION') ? 'CORRECTION' : kind, deltaMl: MOVEMENTS[kind].sign * ml, note: note.trim() },
      })
      onChange(movement.balanceMl)
      history.setData((list) => [movement, ...(list ?? [])].slice(0, 8))
      setAmount('')
      setNote('')
      toast(`Stock is now ${movement.balanceMl} ml.`)
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title="Stock" description="Shared by every size of this fragrance.">
      <p className="text-3xl font-semibold tracking-tight">
        {stockMl} <span className="text-base font-normal text-stone-500">ml</span>
      </p>
      <div className="mt-4 flex flex-col gap-3 border-t border-stone-100 pt-4">
        <Field label="Change" htmlFor="s-kind">
          <Select id="s-kind" value={kind} onChange={(event) => setKind(event.target.value as keyof typeof MOVEMENTS)}>
            {Object.entries(MOVEMENTS).map(([value, item]) => (
              <option key={value} value={value}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Millilitres" htmlFor="s-ml">
          <Input id="s-ml" type="number" min="1" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <Field label="Note" htmlFor="s-note">
          <Input id="s-note" maxLength={500} placeholder="New 100 ml bottle" value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        <Button type="button" onClick={() => void submit()} loading={busy}>
          Update stock
        </Button>
      </div>
      <div className="mt-5 border-t border-stone-100 pt-4">
        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-stone-400">Recent changes</p>
        {!history.data ? (
          <Spinner small />
        ) : history.data.length === 0 ? (
          <p className="text-[13px] text-stone-500">No changes yet.</p>
        ) : (
          <ul className="space-y-2">
            {history.data.map((movement) => (
              <li key={movement.id} className="flex items-start justify-between gap-3 text-[13px]">
                <span className="min-w-0">
                  <span className="font-medium">{MOVEMENT_LABEL[movement.type]}</span>
                  <span className="block truncate text-xs text-stone-500" title={movement.note}>
                    {shortDate(movement.createdAt)} · {movement.note}
                  </span>
                </span>
                <span className={movement.deltaMl > 0 ? 'text-emerald-700' : 'text-stone-600'}>
                  {movement.deltaMl > 0 ? '+' : ''}
                  {movement.deltaMl} ml
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}
