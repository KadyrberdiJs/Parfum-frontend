import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { api, apiUpload } from '../../lib/api'
import { useI18n } from '../../i18n'
import { bottleName } from '../../lib/format'
import { cardSrc } from '../../lib/images'
import type { Image } from '../../lib/types'
import { Link, useRouter } from '../../lib/router'
import { flattenCategories, shortDate, tmt } from '../format'
import type { AdminCategory, AdminProduct, Shop, StockMovement } from '../types'
import { Badge, Button, Card, errorText, ErrorNote, Field, IconButton, Input, Loading, PageHeader, Select, Spinner, Textarea, Toggle, slugify, useApi, useUi } from '../ui'
import { useT, type AdminKey, type AdminT } from '../i18n'

type SizeRow = { key: string; id?: number; ml: string; price: string }
type PendingImage = { key: string; file: File; url: string }
type GalleryItem = { key: string; url: string }
const STANDARD_SIZES = [10, 20, 30, 50]
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
let rowKey = 0
let pendingImageKey = 0
const newRow = (ml: number | string, price = '', id?: number): SizeRow => ({ key: `r${rowKey++}`, id, ml: String(ml), price })

function toDateTimeLocal(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function fromDateTimeLocal(value: string): string | null {
  if (!value.trim()) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function discountedAmount(price: number, percent: number): number {
  return Math.round(price * (100 - percent)) / 100
}

function getDiscountState(percentText: string, startsAt: string, endsAt: string): 'active' | 'scheduled' | 'expired' | null {
  const percent = Number(percentText)
  if (!percentText.trim() || !Number.isInteger(percent) || percent < 1 || percent > 99) return null
  const now = Date.now()
  const start = startsAt ? new Date(startsAt).getTime() : null
  const end = endsAt ? new Date(endsAt).getTime() : null
  if (start !== null && !Number.isNaN(start) && now < start) return 'scheduled'
  if (end !== null && !Number.isNaN(end) && now >= end) return 'expired'
  return 'active'
}

function filterValidImages(files: FileList | null, toast: (message: string, tone?: 'success' | 'error') => void, a: AdminT): File[] {
  if (!files?.length) return []
  const valid: File[] = []
  for (const file of Array.from(files)) {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      toast(a('{file}: choose a JPEG, PNG, WebP or AVIF image.', { file: file.name }), 'error')
      continue
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast(a('{file}: images can be at most 10 MB.', { file: file.name }), 'error')
      continue
    }
    valid.push(file)
  }
  return valid
}

export function ProductEditorPage({ productId }: { productId: number | null }) {
  const a = useT()
  const isNew = productId === null
  const { navigate } = useRouter()
  const { toast, confirm } = useUi()
  const product = useApi<AdminProduct>(isNew ? null : `/products/manage/${productId}`)
  const categories = useApi<AdminCategory[]>('/categories?limit=100')
  const shops = useApi<Shop[]>('/shops/manage')

  const { t } = useI18n()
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
  const [discountPercent, setDiscountPercent] = useState('')
  const [discountStartsAt, setDiscountStartsAt] = useState('')
  const [discountEndsAt, setDiscountEndsAt] = useState('')
  const [initialStock, setInitialStock] = useState('')
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([])
  const objectUrlsRef = useRef<Set<string>>(new Set())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const urls = objectUrlsRef.current
    return () => {
      for (const url of urls) URL.revokeObjectURL(url)
      urls.clear()
    }
  }, [])

  const addPendingImages = (files: FileList | null) => {
    const valid = filterValidImages(files, toast, a)
    if (!valid.length) return
    const next = valid.map((file) => {
      const url = URL.createObjectURL(file)
      objectUrlsRef.current.add(url)
      return { key: `img${pendingImageKey++}`, file, url }
    })
    setPendingImages((current) => [...current, ...next])
  }

  const reorderPendingImage = (from: number, to: number) => {
    if (from === to) return
    setPendingImages((current) => {
      const next = [...current]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      return next
    })
  }

  const removePendingImage = (index: number) => {
    setPendingImages((current) => {
      const target = current[index]
      if (target) {
        URL.revokeObjectURL(target.url)
        objectUrlsRef.current.delete(target.url)
      }
      return current.filter((_, i) => i !== index)
    })
  }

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
    setDiscountPercent(loaded.discountPercent ? String(loaded.discountPercent) : '')
    setDiscountStartsAt(toDateTimeLocal(loaded.discountStartsAt))
    setDiscountEndsAt(toDateTimeLocal(loaded.discountEndsAt))
    setSizes([...loaded.variants].sort((a, b) => a.ml - b.ml).map((variant) => newRow(variant.ml, String(Number(variant.price)), variant.id)))
  }, [product.data])

  useEffect(() => {
    if (isNew && shops.data?.length === 1 && !shopId) setShopId(String(shops.data[0].id))
  }, [isNew, shops.data, shopId])

  const isDirty = (() => {
    if (isNew) {
      return Boolean(
        name.trim() ||
          brand.trim() ||
          description.trim() ||
          categoryId ||
          initialStock ||
          discountPercent.trim() ||
          discountStartsAt ||
          discountEndsAt ||
          pendingImages.length > 0 ||
          sizes.some((row) => row.price.trim()),
      )
    }
    const loaded = product.data
    if (!loaded) return false
    const loadedSizes = [...loaded.variants].sort((a, b) => a.ml - b.ml)
    const sizesChanged =
      sizes.length !== loadedSizes.length ||
      sizes.some((row, index) => row.id !== loadedSizes[index]?.id || Number(row.ml) !== loadedSizes[index]?.ml || Number(row.price) !== Number(loadedSizes[index]?.price))
    return (
      name !== loaded.name ||
      slug !== loaded.slug ||
      brand !== (loaded.brand ?? '') ||
      description !== (loaded.description ?? '') ||
      categoryId !== String(loaded.categoryId) ||
      isActive !== loaded.isActive ||
      discountPercent !== (loaded.discountPercent ? String(loaded.discountPercent) : '') ||
      discountStartsAt !== toDateTimeLocal(loaded.discountStartsAt) ||
      discountEndsAt !== toDateTimeLocal(loaded.discountEndsAt) ||
      sizesChanged
    )
  })()

  useEffect(() => {
    if (!isDirty) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [isDirty])

  const categoryOptions = flattenCategories(categories.data ?? [])

  const applyPerMl = () => {
    const value = Number(perMl)
    if (!(value > 0)) return toast(a('Enter a price per ml first.'), 'error')
    setSizes((rows) => rows.map((row) => (Number(row.ml) > 0 ? { ...row, price: String(Math.round(value * Number(row.ml) * 100) / 100) } : row)))
  }

  const validate = () => {
    const found: Record<string, string> = {}
    if (name.trim().length < 2) found.name = a('Enter the fragrance name.')
    const isSlugLeftToServer = isNew && slug === ''
    if (!isSlugLeftToServer && !SLUG.test(slug)) found.slug = a('Lowercase letters, numbers and hyphens only.')
    if (!categoryId) found.categoryId = a('Choose a category.')
    if (!shopId) found.shopId = a('Choose the shop that sells it.')
    if (sizes.length === 0) found.sizes = a('Add at least one size.')
    const seen = new Set<number>()
    for (const row of sizes) {
      const ml = Number(row.ml)
      if (!Number.isInteger(ml) || ml <= 0) found.sizes = a('Each size needs a whole number of ml.')
      else if (seen.has(ml)) found.sizes = a('{ml} ml is listed twice.', { ml })
      else if (!(Number(row.price) > 0)) found.sizes = a('Set a price for {ml} ml.', { ml })
      seen.add(ml)
    }
    if (isNew && initialStock && !(Number.isInteger(Number(initialStock)) && Number(initialStock) >= 0)) found.initialStock = a('Whole millilitres, 0 or more.')
    if (discountPercent.trim()) {
      const pct = Number(discountPercent)
      if (!Number.isInteger(pct) || pct < 1 || pct > 99) found.discountPercent = a('Enter a whole number from 1 to 99.')
    } else if (discountStartsAt || discountEndsAt) {
      found.discountPercent = a('Set a discount percentage before adding dates.')
    }
    if (discountStartsAt && discountEndsAt && new Date(discountEndsAt) <= new Date(discountStartsAt)) {
      found.discountEndsAt = a('End date must be after start date.')
    }
    setErrors(found)
    return Object.keys(found).length === 0
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!validate()) return toast(a('Please check the highlighted fields.'), 'error')
    setSaving(true)
    const parsedDiscountPercent = discountPercent.trim() ? Number(discountPercent) : null
    const parsedDiscountStartsAt = parsedDiscountPercent ? fromDateTimeLocal(discountStartsAt) : null
    const parsedDiscountEndsAt = parsedDiscountPercent ? fromDateTimeLocal(discountEndsAt) : null
    const base = {
      name: name.trim(),
      // Left empty on create, the API makes a free slug from the name.
      slug: slug || undefined,
      // On edit, null clears a field; on create it is simply left out.
      brand: brand.trim() || (isNew ? undefined : null),
      description: description.trim() || (isNew ? undefined : null),
      categoryId: Number(categoryId),
      isActive,
      discountPercent: isNew ? (parsedDiscountPercent ?? undefined) : parsedDiscountPercent,
      discountStartsAt: isNew ? (parsedDiscountStartsAt ?? undefined) : parsedDiscountStartsAt,
      discountEndsAt: isNew ? (parsedDiscountEndsAt ?? undefined) : parsedDiscountEndsAt,
    }
    try {
      if (isNew) {
        const created = await api<AdminProduct>('/products', {
          method: 'POST',
          body: { ...base, shopId: Number(shopId), stockMl: initialStock ? Number(initialStock) : 0, variants: sizes.map((row) => ({ ml: Number(row.ml), price: Number(row.price) })) },
        })
        if (pendingImages.length > 0) {
          try {
            const form = new FormData()
            for (const item of pendingImages) form.append('images', item.file)
            await apiUpload<Image[]>(`/products/${created.id}/images`, form, 'POST')
            toast(a('Product created.'))
          } catch (uploadError) {
            toast(a('Product created, but photos could not be uploaded: {error}', { error: errorText(uploadError) }), 'error')
          }
        } else {
          toast(a('Product created. You can add photos anytime.'))
        }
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
        toast(a('Changes saved.'))
      }
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    const ok = await confirm({
      title: a('Delete {name}?', { name }),
      message: a('A product that has stock history or orders is hidden from the shop instead of deleted, so your records stay complete.'),
      confirmLabel: a('Delete product'),
      danger: true,
    })
    if (!ok) return
    try {
      await api(`/products/${productId}`, { method: 'DELETE' })
      toast(a('Product removed from the shop.'))
      navigate('/admin/products')
    } catch (caught) {
      toast(errorText(caught), 'error')
    }
  }

  if (product.error) return <ErrorNote message={product.error} onRetry={product.reload} />
  if (!isNew && !product.data) return <Loading />

  const previewDiscountPercent =
    discountPercent.trim() && Number.isInteger(Number(discountPercent)) && Number(discountPercent) >= 1 && Number(discountPercent) <= 99
      ? Number(discountPercent)
      : null
  const discountState = getDiscountState(discountPercent, discountStartsAt, discountEndsAt)

  return (
    <form onSubmit={save} noValidate className="pb-20 lg:pb-0">
      <PageHeader
        back={
          <Link
            to="/admin/products"
            onClick={(event) => {
              if (!isDirty) return
              event.preventDefault()
              void confirm({
                title: a('Discard unsaved changes?'),
                message: a('Your edits to this product have not been saved yet.'),
                confirmLabel: a('Discard'),
                danger: true,
              }).then((ok) => ok && navigate('/admin/products'))
            }}
            className="mb-2 hidden items-center gap-1 text-[13px] text-stone-500 hover:text-stone-900 lg:inline-flex"
          >
            <Icon name="left" size={14} /> Products
          </Link>
        }
        title={isNew ? a('New product') : name || a('Product')}
        description={isNew ? a('Add the fragrance details, sizes, prices and photos.') : undefined}
        actions={
          <>
            {!isNew && product.data?.isActive && (
              <a href={`/products/${product.data.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 text-sm text-stone-700 hover:bg-stone-50 lg:border-0 lg:bg-transparent lg:text-stone-600 lg:hover:bg-stone-100">
                <Icon name="external" size={16} /> View in shop
              </a>
            )}
            <Button type="submit" variant="primary" loading={saving} className="hidden lg:inline-flex">
              {isNew ? a('Create product') : a('Save changes')}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card title={a('Details')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={a('Fragrance name')} htmlFor="p-name" error={errors.name}>
                <Input id="p-name" value={name} placeholder="Oud Wood" onChange={(event) => {
                  setName(event.target.value)
                  if (!slugTouched) setSlug(slugify(event.target.value))
                }} />
              </Field>
              <Field label={a('House / brand')} htmlFor="p-brand" hint={a('Shown under the name, e.g. Tom Ford.')}>
                <Input id="p-brand" value={brand} placeholder="Tom Ford" onChange={(event) => setBrand(event.target.value)} />
              </Field>
              <Field label={a('Web address')} htmlFor="p-slug" error={errors.slug} hint={slug ? `gladius…/products/${slug}` : 'Leave empty to make it from the name.'}>
                <Input id="p-slug" value={slug} onChange={(event) => {
                  setSlugTouched(true)
                  setSlug(slugify(event.target.value))
                }} />
              </Field>
              <Field label={a('Category')} htmlFor="p-cat" error={errors.categoryId}>
                <Select id="p-cat" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
                  <option value="">{a('Choose…')}</option>
                  {categoryOptions.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </Select>
              </Field>
              {isNew && (shops.data?.length ?? 0) > 1 && (
                <Field label={a('Shop')} htmlFor="p-shop" error={errors.shopId}>
                  <Select id="p-shop" value={shopId} onChange={(event) => setShopId(event.target.value)}>
                    <option value="">{a('Choose…')}</option>
                    {shops.data!.map((shop) => (
                      <option key={shop.id} value={shop.id}>
                        {shop.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              <Field label={a('Description')} htmlFor="p-desc" className="sm:col-span-2" hint={a('{count} / 500 · Mention the notes: top, heart and base.', { count: description.length })}>
                <Textarea id="p-desc" maxLength={500} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} />
              </Field>
            </div>
            {isNew && shops.data?.length === 0 && <p className="mt-4 text-sm text-red-700">{a('Your account has no shop yet, so products cannot be created.')}</p>}
          </Card>

          <Card title={a('Sizes and prices')} description={a('Every size has its own price. The shop shows the price per ml from the smallest size.')}>
            <div className="mb-4 flex flex-col gap-2 rounded-xl bg-stone-50 p-3 sm:flex-row sm:items-end sm:rounded-md">
              <Field label={a('Quick fill: price per ml (TMT)')} htmlFor="p-perml" className="flex-1 sm:max-w-[224px]">
                <Input id="p-perml" type="number" min="0" step="0.01" inputMode="decimal" value={perMl} placeholder="12" onChange={(event) => setPerMl(event.target.value)} />
              </Field>
              <Button type="button" onClick={applyPerMl} className="w-full sm:w-auto">
                {a('Fill all prices')}
              </Button>
            </div>

            {/* Mobile size cards */}
            <div className="flex flex-col gap-2.5 sm:hidden">
              {sizes.map((row) => {
                const ml = Number(row.ml)
                const price = Number(row.price)
                return (
                  <div key={row.key} className="rounded-xl border border-stone-200 bg-stone-50/40 p-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-medium text-stone-600">Size (ml)</span>
                        <Input
                          aria-label={a('Size in ml')}
                          type="number"
                          min="1"
                          step="1"
                          inputMode="numeric"
                          value={row.ml}
                          onChange={(event) => setSizes((rows) => rows.map((item) => (item.key === row.key ? { ...item, ml: event.target.value } : item)))}
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-medium text-stone-600">Price (TMT)</span>
                        <Input
                          aria-label={a('Price for {ml} ml', { ml: row.ml })}
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          value={row.price}
                          onChange={(event) => setSizes((rows) => rows.map((item) => (item.key === row.key ? { ...item, price: event.target.value } : item)))}
                        />
                      </label>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-stone-500">
                      <span className="truncate">
                        {ml > 0 ? bottleName(ml, t) : a('Enter size')}
                        {ml > 0 && price > 0 ? ` · ${tmt(Math.round((price / ml) * 100) / 100)}/ml` : ''}
                        {previewDiscountPercent && price > 0 ? ` · ${a('Sale price')}: ${tmt(discountedAmount(price, previewDiscountPercent))}` : ''}
                      </span>
                      <IconButton type="button" label={a('Remove {ml} ml', { ml: row.ml })} icon="trash" className="-mr-1.5" onClick={() => setSizes((rows) => rows.filter((item) => item.key !== row.key))} />
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Desktop size table */}
            <div className="hidden overflow-hidden rounded-md border border-stone-200 sm:block">
              <table className="w-full text-left">
                <thead className="bg-stone-50 text-xs text-stone-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">Size (ml)</th>
                    <th className="px-3 py-2 font-medium">{a('Bottle')}</th>
                    <th className="px-3 py-2 font-medium">Price (TMT)</th>
                    {previewDiscountPercent && <th className="px-3 py-2 font-medium">{a('Sale price')}</th>}
                    <th className="px-3 py-2 font-medium">{a('Per ml')}</th>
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
                          <Input aria-label={a('Size in ml')} type="number" min="1" step="1" value={row.ml} className="h-9 w-24" onChange={(event) => setSizes((rows) => rows.map((item) => (item.key === row.key ? { ...item, ml: event.target.value } : item)))} />
                        </td>
                        <td className="px-3 py-2 text-[13px] text-stone-500">{ml > 0 ? bottleName(ml, t) : '—'}</td>
                        <td className="px-3 py-2">
                          <Input aria-label={a('Price for {ml} ml', { ml: row.ml })} type="number" min="0" step="0.01" inputMode="decimal" value={row.price} className="h-9 w-32" onChange={(event) => setSizes((rows) => rows.map((item) => (item.key === row.key ? { ...item, price: event.target.value } : item)))} />
                        </td>
                        {previewDiscountPercent && (
                          <td className="px-3 py-2 text-[13px] font-medium text-brand-700">
                            {price > 0 ? tmt(discountedAmount(price, previewDiscountPercent)) : '—'}
                          </td>
                        )}
                        <td className="px-3 py-2 text-[13px] text-stone-500">{ml > 0 && price > 0 ? tmt(Math.round((price / ml) * 100) / 100) : '—'}</td>
                        <td className="px-3 py-2">
                          <IconButton type="button" label={a('Remove {ml} ml', { ml: row.ml })} icon="trash" onClick={() => setSizes((rows) => rows.filter((item) => item.key !== row.key))} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {errors.sizes && <p className="mt-2 text-xs text-red-700">{errors.sizes}</p>}
            <Button type="button" size="sm" variant="ghost" icon="plus" className="mt-3" onClick={() => setSizes((rows) => [...rows, newRow('')])}>
              {a('Add size')}
            </Button>
          </Card>

          <Card
            title={a('Discount')}
            description={a('Optional percentage off applied to every size.')}
            actions={
              <div className="flex items-center gap-2">
                {discountState === 'active' && <Badge tone="green">{a('Active now')}</Badge>}
                {discountState === 'scheduled' && <Badge tone="amber">{a('Scheduled')}</Badge>}
                {discountState === 'expired' && <Badge tone="neutral">{a('Expired')}</Badge>}
                {(discountPercent || discountStartsAt || discountEndsAt) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setDiscountPercent('')
                      setDiscountStartsAt('')
                      setDiscountEndsAt('')
                    }}
                  >
                    {a('Remove discount')}
                  </Button>
                )}
              </div>
            }
          >
            <div className="grid gap-4 sm:grid-cols-3">
              <Field
                label={a('Discount (%)')}
                htmlFor="p-discount"
                error={errors.discountPercent}
                hint={a('Leave empty for no discount. Whole number from 1 to 99.')}
              >
                <Input
                  id="p-discount"
                  type="number"
                  min="1"
                  max="99"
                  step="1"
                  inputMode="numeric"
                  placeholder="20"
                  value={discountPercent}
                  onChange={(event) => setDiscountPercent(event.target.value)}
                />
              </Field>
              <Field label={a('Starts at (optional)')} htmlFor="p-discount-start">
                <Input
                  id="p-discount-start"
                  type="datetime-local"
                  value={discountStartsAt}
                  onChange={(event) => setDiscountStartsAt(event.target.value)}
                />
              </Field>
              <Field label={a('Ends at (optional)')} htmlFor="p-discount-end" error={errors.discountEndsAt}>
                <Input
                  id="p-discount-end"
                  type="datetime-local"
                  value={discountEndsAt}
                  onChange={(event) => setDiscountEndsAt(event.target.value)}
                />
              </Field>
            </div>
          </Card>

          {isNew ? (
            <ImagesGalleryCard
              items={pendingImages}
              busy={saving}
              onAdd={addPendingImages}
              onReorder={reorderPendingImage}
              onRemove={removePendingImage}
            />
          ) : (
            productId !== null && <ImagesCard productId={productId} images={product.data!.images} onChange={(images) => product.setData((current) => (current ? { ...current, images } : current))} />
          )}
        </div>

        <div className="flex flex-col gap-6">
          <Card title={a('Visibility')}>
            <Toggle checked={isActive} onChange={setIsActive} label={a('On sale in the shop')} description={a('Hidden products keep their data and orders.')} />
          </Card>
          {isNew ? (
            <Card title={a('Starting stock')}>
              <Field label={a('Millilitres in stock')} htmlFor="p-stock" error={errors.initialStock} hint={a('How much perfume you have to refill from. Leave empty for 0.')}>
                <Input id="p-stock" type="number" min="0" step="1" value={initialStock} onChange={(event) => setInitialStock(event.target.value)} />
              </Field>
            </Card>
          ) : (
            <StockCard productId={productId!} stockMl={product.data!.stockMl} onChange={(stockMl) => product.setData((current) => (current ? { ...current, stockMl } : current))} />
          )}
          {!isNew && (
            <Card title={a('Delete')}>
              <p className="mb-3 text-[13px] text-stone-500">{a('Products with history are hidden instead of deleted.')}</p>
              <Button type="button" variant="danger" icon="trash" className="w-full sm:w-auto" onClick={() => void remove()}>
                {a('Delete product')}
              </Button>
            </Card>
          )}
        </div>
      </div>

      {/* Mobile sticky save bar above bottom navigation */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t border-stone-200 bg-white/95 px-4 py-2.5 backdrop-blur-md lg:hidden">
        <Button type="submit" variant="primary" loading={saving} className="w-full">
          {isNew ? a('Create product') : a('Save changes')}
        </Button>
      </div>
    </form>
  )
}

function ImagesCard({ productId, images, onChange }: { productId: number; images: Image[]; onChange: (images: Image[]) => void }) {
  const a = useT()
  const { toast, confirm } = useUi()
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
    const valid = filterValidImages(files, toast, a)
    if (!valid.length) return
    const form = new FormData()
    for (const file of valid) form.append('images', file)
    void run(() => apiUpload<Image[]>(`/products/${productId}/images`, form, 'POST'), valid.length > 1 ? a('Photos added.') : a('Photo added.'))
  }
  const reorder = (from: number, to: number) => {
    if (from === to) return
    const ids = images.map((image) => image.id)
    const [moved] = ids.splice(from, 1)
    ids.splice(to, 0, moved)
    void run(() => api<Image[]>(`/products/${productId}/images/order`, { method: 'PATCH', body: { imageIds: ids } }))
  }
  const remove = async (index: number) => {
    const image = images[index]
    if (!image) return
    if (!(await confirm({ title: a('Remove this photo?'), message: a('It is deleted from the shop.'), confirmLabel: a('Remove'), danger: true }))) return
    void run(() => api<Image[]>(`/products/${productId}/images/${image.id}`, { method: 'DELETE' }), 'Photo removed.')
  }

  return (
    <ImagesGalleryCard
      items={images.map((image) => ({ key: String(image.id), url: cardSrc(image) }))}
      busy={busy}
      onAdd={upload}
      onReorder={reorder}
      onRemove={(index) => void remove(index)}
    />
  )
}

function ImagesGalleryCard({
  items,
  busy = false,
  onAdd,
  onReorder,
  onRemove,
}: {
  items: GalleryItem[]
  busy?: boolean
  onAdd: (files: FileList | null) => void
  onReorder: (from: number, to: number) => void
  onRemove: (index: number) => void
}) {
  const a = useT()
  const input = useRef<HTMLInputElement>(null)
  const [draggingFiles, setDraggingFiles] = useState(false)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)

  return (
    <Card
      title={a('Photos')}
      description={a('The first photo is the main picture — show the original bottle. Drag or use arrows to reorder.')}
      actions={
        <Button type="button" size="sm" icon="plus" loading={busy} onClick={() => input.current?.click()}>
          {a('Add photos')}
        </Button>
      }
    >
      <div
        onDragOver={(event) => {
          if (dragIndex !== null) return
          event.preventDefault()
          if (!busy) setDraggingFiles(true)
        }}
        onDragLeave={() => setDraggingFiles(false)}
        onDrop={(event) => {
          if (dragIndex !== null) return
          event.preventDefault()
          setDraggingFiles(false)
          if (!busy) onAdd(event.dataTransfer.files)
        }}
      >
        {items.length === 0 ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => input.current?.click()}
            className={`flex w-full flex-col items-center gap-1 rounded-md border border-dashed py-10 text-sm text-stone-500 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50 ${draggingFiles ? 'border-brand-500 bg-brand-50/40' : 'border-stone-300'}`}
          >
            <Icon name="plus" />
            {a('Drop photos here or click to add')}
            <span className="text-xs">{a('JPEG, PNG, WebP or AVIF, up to 10 MB each')}</span>
          </button>
        ) : (
          <ul className={`grid grid-cols-2 gap-3 rounded-md sm:grid-cols-4 ${draggingFiles ? 'ring-2 ring-brand-500 ring-offset-2' : ''}`}>
            {items.map((image, index) => (
              <li
                key={image.key}
                draggable={!busy && items.length > 1}
                onDragStart={(event) => {
                  setDragIndex(index)
                  event.dataTransfer.effectAllowed = 'move'
                }}
                onDragOver={(event) => {
                  if (dragIndex === null) return
                  event.preventDefault()
                  if (dropIndex !== index) setDropIndex(index)
                }}
                onDrop={(event) => {
                  if (dragIndex === null) return
                  event.preventDefault()
                  if (!busy && dragIndex !== index) onReorder(dragIndex, index)
                  setDragIndex(null)
                  setDropIndex(null)
                }}
                onDragEnd={() => {
                  setDragIndex(null)
                  setDropIndex(null)
                }}
                className={`group relative rounded-md transition-opacity ${dragIndex === index ? 'opacity-40' : ''} ${dropIndex === index && dragIndex !== index ? 'ring-2 ring-brand-500 ring-offset-2' : ''}`}
              >
                <div className="relative aspect-[5/7] cursor-grab overflow-hidden rounded-md border border-stone-200 bg-stone-100 active:cursor-grabbing">
                  <img src={image.url} alt="" className="h-full w-full object-cover" draggable={false} />
                  {index === 0 && (
                    <span className="absolute left-1.5 top-1.5">
                      <Badge tone="brand">{a('Main')}</Badge>
                    </span>
                  )}
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="flex">
                    <IconButton type="button" label={a('Move earlier')} icon="left" disabled={busy || index === 0} onClick={() => onReorder(index, index - 1)} />
                    <IconButton type="button" label={a('Move later')} icon="right" disabled={busy || index === items.length - 1} onClick={() => onReorder(index, index + 1)} />
                  </span>
                  <IconButton type="button" label={a('Remove photo')} icon="trash" disabled={busy} onClick={() => onRemove(index)} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <input
        ref={input}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="hidden"
        onChange={(event) => {
          onAdd(event.target.files)
          event.target.value = ''
        }}
      />
    </Card>
  )
}

const MOVEMENTS: Record<'REFILL' | 'RETURN' | 'SPILLAGE' | 'CORRECTION_ADD' | 'CORRECTION_REMOVE', { label: AdminKey; sign: 1 | -1 }> = {
  REFILL: { label: 'Refill — new stock arrived', sign: 1 },
  RETURN: { label: 'Return — perfume came back', sign: 1 },
  SPILLAGE: { label: 'Spillage — perfume lost', sign: -1 },
  CORRECTION_ADD: { label: 'Correction — add', sign: 1 },
  CORRECTION_REMOVE: { label: 'Correction — remove', sign: -1 },
}

const MOVEMENT_LABEL: Record<StockMovement['type'], AdminKey> = { REFILL: 'Refill', SALE: 'Sale', RETURN: 'Return', SPILLAGE: 'Spillage', CORRECTION: 'Correction', PURCHASE: 'Purchase', SUPPLIER_RETURN: 'Return to supplier' }

function StockCard({ productId, stockMl, onChange }: { productId: number; stockMl: number; onChange: (stockMl: number) => void }) {
  const a = useT()
  const { toast } = useUi()
  const history = useApi<StockMovement[]>(`/products/${productId}/stock-movements?limit=8`)
  const [kind, setKind] = useState<keyof typeof MOVEMENTS>('REFILL')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    const ml = Number(amount)
    if (!Number.isInteger(ml) || ml <= 0) return toast(a('Enter whole millilitres.'), 'error')
    if (!note.trim()) return toast(a('Add a short note so the history stays clear.'), 'error')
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
      toast(a('Stock is now {ml} ml.', { ml: movement.balanceMl }))
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title={a('Stock')} description={a('Shared by every size of this fragrance.')}>
      <p className="text-3xl font-semibold tracking-tight">
        {stockMl} <span className="text-base font-normal text-stone-500">{a('ml')}</span>
      </p>
      <div className="mt-4 flex flex-col gap-3 border-t border-stone-100 pt-4">
        <Field label={a('Change')} htmlFor="s-kind">
          <Select id="s-kind" value={kind} onChange={(event) => setKind(event.target.value as keyof typeof MOVEMENTS)}>
            {Object.entries(MOVEMENTS).map(([value, item]) => (
              <option key={value} value={value}>
                {a(item.label)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={a('Millilitres')} htmlFor="s-ml">
          <Input id="s-ml" type="number" min="1" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <Field label={a('Note')} htmlFor="s-note">
          <Input id="s-note" maxLength={500} placeholder={a('New 100 ml bottle')} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        <Button type="button" onClick={() => void submit()} loading={busy}>
          {a('Update stock')}
        </Button>
      </div>
      <div className="mt-5 border-t border-stone-100 pt-4">
        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-stone-400">{a('Recent changes')}</p>
        {!history.data ? (
          <Spinner small />
        ) : history.data.length === 0 ? (
          <p className="text-[13px] text-stone-500">{a('No changes yet.')}</p>
        ) : (
          <ul className="space-y-2">
            {history.data.map((movement) => (
              <li key={movement.id} className="flex items-start justify-between gap-3 text-[13px]">
                <span className="min-w-0">
                  <span className="font-medium">{a(MOVEMENT_LABEL[movement.type])}</span>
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
