import { useEffect, useState } from 'react'
import { Icon } from '../../components/Icon'
import { api, apiUpload } from '../../lib/api'
import type { HomeSectionType } from '../../lib/types'
import type { AdminAnnouncement, AdminCategory, AdminCollection, AdminHomeItem, AdminHomeSection, HomeManage } from '../types'
import { Badge, Button, Card, cx, errorText, ErrorNote, Field, IconButton, ImagePicker, Input, Loading, Modal, PageHeader, Select, Textarea, Toggle, useApi, useUi } from '../ui'

type FieldKey = 'eyebrow' | 'title' | 'body' | 'linkLabel' | 'linkUrl' | 'categoryId' | 'collectionId'
type Slot = 'primary' | 'secondary'

type TypeConfig = {
  label: string
  help: string
  fields: FieldKey[]
  sectionImage?: string
  labels?: Partial<Record<FieldKey, string>>
  items?: { label: string; fields: FieldKey[]; images?: Slot[]; labels?: Partial<Record<FieldKey, string>>; help?: string }
}

const TYPES: Record<HomeSectionType, TypeConfig> = {
  HERO: {
    label: 'Hero slideshow',
    help: 'Large pictures at the very top. Slides change every few seconds; each can show one or two pictures side by side.',
    fields: [],
    items: { label: 'Slide', fields: ['eyebrow', 'title', 'linkLabel', 'linkUrl'], images: ['primary', 'secondary'], help: 'Use tall pictures; on phones only the first picture is shown.' },
  },
  PRODUCT_TABS: {
    label: 'Products in tabs',
    help: 'A heading, a short text and tabs (e.g. Women / Men / Unisex). Each tab shows four fragrances from its category or collection.',
    fields: ['title', 'body', 'linkLabel', 'linkUrl'],
    labels: { body: 'Introduction text' },
    items: { label: 'Tab', fields: ['title', 'categoryId', 'collectionId'], labels: { title: 'Tab name' } },
  },
  TILES: {
    label: 'Picture tiles',
    help: 'Three tall pictures in a row, each with a short title and a link.',
    fields: [],
    items: { label: 'Tile', fields: ['eyebrow', 'title', 'linkLabel', 'linkUrl'], images: ['primary'] },
  },
  FEATURED: {
    label: 'Featured collection',
    help: 'A large picture next to a carousel of fragrances — e.g. “Perfumes for Winter”. Pick a collection (or a category) to fill the carousel.',
    fields: ['eyebrow', 'title', 'collectionId', 'categoryId', 'linkLabel', 'linkUrl'],
    sectionImage: 'Picture',
    labels: { linkLabel: 'Button text' },
  },
  EDITORIAL: {
    label: 'Story block',
    help: 'A centred title and text with one picture underneath.',
    fields: ['title', 'body', 'eyebrow', 'linkLabel', 'linkUrl'],
    sectionImage: 'Picture',
    labels: { eyebrow: 'Caption on the picture' },
  },
  GIFTS: {
    label: 'Gift section',
    help: 'Like a story block, followed automatically by your gift wrapping options. Links to “/#gift” scroll here.',
    fields: ['title', 'body', 'eyebrow', 'linkLabel', 'linkUrl'],
    sectionImage: 'Picture',
    labels: { eyebrow: 'Caption on the picture' },
  },
  SERVICES: {
    label: 'Service highlights',
    help: 'A row of short promises with icons, e.g. “Refilled to order”, “Delivery or pickup”.',
    fields: [],
    items: { label: 'Highlight', fields: ['eyebrow', 'title', 'body', 'linkLabel', 'linkUrl'], labels: { eyebrow: 'Icon', body: 'Text' } },
  },
}

const FIELD_LABEL: Record<FieldKey, string> = {
  eyebrow: 'Small text above the title',
  title: 'Title',
  body: 'Text',
  linkLabel: 'Link text',
  linkUrl: 'Link to',
  categoryId: 'Category',
  collectionId: 'Collection',
}

const ICONS = [
  { value: '', label: 'No icon' },
  { value: 'refill', label: 'Bottle' },
  { value: 'phone', label: 'Phone' },
  { value: 'gift', label: 'Gift' },
  { value: 'truck', label: 'Delivery' },
  { value: 'instagram', label: 'Instagram' },
]

type Values = Record<FieldKey, string>
type Lists = { categories: AdminCategory[]; collections: AdminCollection[] }

const SAFE_LINK = /^(\/(?!\/)\S*|https?:\/\/\S+)$/

function toValues(source: Partial<Record<FieldKey, string | number | null>>): Values {
  const value = (key: FieldKey) => (source[key] === null || source[key] === undefined ? '' : String(source[key]))
  return { eyebrow: value('eyebrow'), title: value('title'), body: value('body'), linkLabel: value('linkLabel'), linkUrl: value('linkUrl'), categoryId: value('categoryId'), collectionId: value('collectionId') }
}

function toBody(values: Values, fields: FieldKey[]) {
  const body: Record<string, string | number | null> = {}
  for (const key of fields) {
    const raw = values[key].trim()
    body[key] = key === 'categoryId' || key === 'collectionId' ? (raw ? Number(raw) : null) : raw || null
  }
  return body
}

function linkError(values: Values) {
  return values.linkUrl.trim() && !SAFE_LINK.test(values.linkUrl.trim()) ? 'Start with “/” for a page of this site, or https:// for another site.' : undefined
}

export function LandingPage() {
  const page = useApi<HomeManage>('/home/manage')
  const categories = useApi<AdminCategory[]>('/categories?limit=100')
  const collections = useApi<AdminCollection[]>('/collections/manage')
  const { toast, confirm } = useUi()
  const [openId, setOpenId] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)

  const lists: Lists = { categories: categories.data ?? [], collections: collections.data ?? [] }
  const replaceSection = (section: AdminHomeSection) => page.setData((data) => (data ? { ...data, sections: data.sections.map((item) => (item.id === section.id ? section : item)) } : data))

  const moveSection = async (index: number, delta: number) => {
    if (!page.data) return
    const ids = page.data.sections.map((section) => section.id)
    const [moved] = ids.splice(index, 1)
    ids.splice(index + delta, 0, moved)
    try {
      page.setData(await api<HomeManage>('/home/sections/order', { method: 'PATCH', body: { ids } }))
    } catch (caught) {
      toast(errorText(caught), 'error')
    }
  }

  const removeSection = async (section: AdminHomeSection) => {
    if (!(await confirm({ title: `Delete “${section.title || TYPES[section.type].label}”?`, message: 'Its texts, items and pictures are deleted. To keep it for later, switch it off instead.', confirmLabel: 'Delete section', danger: true }))) return
    try {
      await api(`/home/sections/${section.id}`, { method: 'DELETE' })
      page.setData((data) => (data ? { ...data, sections: data.sections.filter((item) => item.id !== section.id) } : data))
      toast('Section deleted.')
    } catch (caught) {
      toast(errorText(caught), 'error')
    }
  }

  const toggleSection = async (section: AdminHomeSection, isActive: boolean) => {
    try {
      replaceSection(await api<AdminHomeSection>(`/home/sections/${section.id}`, { method: 'PATCH', body: { isActive } }))
      toast(isActive ? 'Section is visible on the website.' : 'Section hidden.')
    } catch (caught) {
      toast(errorText(caught), 'error')
    }
  }

  const addSection = async (type: HomeSectionType) => {
    try {
      const created = await api<AdminHomeSection>('/home/sections', { method: 'POST', body: { type, isActive: false } })
      page.setData((data) => (data ? { ...data, sections: [...data.sections, created] } : data))
      setAdding(false)
      setOpenId(created.id)
      toast('Section added at the bottom, hidden until you switch it on.')
    } catch (caught) {
      toast(errorText(caught), 'error')
    }
  }

  if (page.error) return <ErrorNote message={page.error} onRetry={page.reload} />
  if (!page.data) return <Loading />

  return (
    <>
      <PageHeader
        title="Landing page"
        description="Everything on the home page: the messages in the top bar and the sections below the menu, in the order shown here. Changes are live as soon as you save."
        actions={
          <>
            <a href="/" target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-md px-3 text-sm text-stone-600 hover:bg-stone-100">
              <Icon name="external" size={16} /> View website
            </a>
            <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>
              Add section
            </Button>
          </>
        }
      />

      <Announcements list={page.data.announcements} onChange={(announcements) => page.setData((data) => (data ? { ...data, announcements } : data))} />

      <h2 className="mb-3 mt-8 text-[13px] font-medium uppercase tracking-wider text-stone-400">Sections, top to bottom</h2>
      <div className="flex flex-col gap-3">
        {page.data.sections.map((section, index) => {
          const config = TYPES[section.type]
          const open = openId === section.id
          return (
            <section key={section.id} className={cx('rounded-xl border bg-white sm:rounded-lg', open ? 'border-stone-300 shadow-sm' : 'border-stone-200/90')}>
              <header className="flex flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-3 sm:py-3">
                <button className="order-1 min-w-0 flex-1 text-left sm:order-2" onClick={() => setOpenId(open ? null : section.id)} aria-expanded={open}>
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-stone-900">{section.title || firstItemTitle(section) || config.label}</span>
                    <Badge tone="neutral">{config.label}</Badge>
                    {!section.isActive && <Badge tone="amber">Hidden</Badge>}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-stone-500">{summary(section)}</span>
                </button>
                <div className="order-2 flex items-center justify-between gap-2 border-t border-stone-100 pt-2 sm:contents">
                  <span className="flex sm:order-1 sm:flex-col">
                    <IconButton label="Move up" icon="up" disabled={index === 0} onClick={() => void moveSection(index, -1)} />
                    <IconButton label="Move down" icon="down" disabled={index === page.data!.sections.length - 1} onClick={() => void moveSection(index, 1)} />
                  </span>
                  <span className="flex items-center gap-2 sm:order-3">
                    <Toggle checked={section.isActive} onChange={(value) => void toggleSection(section, value)} label="" />
                    <IconButton label={open ? 'Close' : 'Edit'} icon={open ? 'up' : 'edit'} onClick={() => setOpenId(open ? null : section.id)} />
                  </span>
                </div>
              </header>
              {open && (
                <div className="border-t border-stone-100 px-4 pb-5 pt-4 sm:px-6">
                  <p className="mb-5 rounded-md bg-stone-50 px-3 py-2 text-[13px] text-stone-600">{config.help}</p>
                  <SectionEditor section={section} config={config} lists={lists} onSaved={replaceSection} />
                  <div className="mt-6 flex justify-end border-t border-stone-100 pt-4">
                    <Button variant="danger" size="sm" icon="trash" onClick={() => void removeSection(section)}>
                      Delete section
                    </Button>
                  </div>
                </div>
              )}
            </section>
          )
        })}
        {page.data.sections.length === 0 && (
          <Card>
            <p className="text-center text-sm text-stone-500">The landing page is empty. Add a hero slideshow to start.</p>
          </Card>
        )}
      </div>

      <Modal open={adding} title="Add a section" description="It is added at the bottom and stays hidden until you switch it on." onClose={() => setAdding(false)} wide>
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(TYPES) as HomeSectionType[]).map((type) => (
            <button key={type} onClick={() => void addSection(type)} className="rounded-lg border border-stone-200 p-4 text-left hover:border-brand-500 hover:bg-brand-50/40">
              <p className="font-medium">{TYPES[type].label}</p>
              <p className="mt-1 text-[13px] text-stone-500">{TYPES[type].help}</p>
            </button>
          ))}
        </div>
      </Modal>
    </>
  )
}

function firstItemTitle(section: AdminHomeSection) {
  return section.items.find((item) => item.title)?.title
}

function summary(section: AdminHomeSection) {
  const config = TYPES[section.type]
  if (config.items) return `${section.items.length} ${config.items.label.toLowerCase()}${section.items.length === 1 ? '' : 's'}`
  if (section.type === 'FEATURED') return section.collection ? `Shows the “${section.collection.name}” collection` : section.category ? `Shows ${section.category.name}` : 'Choose a collection to fill the carousel'
  return section.image ? 'With picture' : 'No picture yet'
}

// ───────────── Section and item forms

function SectionEditor({ section, config, lists, onSaved }: { section: AdminHomeSection; config: TypeConfig; lists: Lists; onSaved: (section: AdminHomeSection) => void }) {
  const { toast, confirm } = useUi()
  const [values, setValues] = useState<Values>(() => toValues(section))
  const [saving, setSaving] = useState(false)
  const [itemOpen, setItemOpen] = useState<number | null>(null)
  const dirty = config.fields.some((key) => values[key] !== toValues(section)[key])

  const save = async () => {
    const error = linkError(values)
    if (error) return toast(error, 'error')
    setSaving(true)
    try {
      onSaved(await api<AdminHomeSection>(`/home/sections/${section.id}`, { method: 'PATCH', body: toBody(values, config.fields) }))
      toast('Section saved.')
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setSaving(false)
    }
  }

  const addItem = async () => {
    try {
      const updated = await api<AdminHomeSection>(`/home/sections/${section.id}/items`, { method: 'POST', body: {} })
      onSaved(updated)
      setItemOpen(updated.items.at(-1)?.id ?? null)
    } catch (caught) {
      toast(errorText(caught), 'error')
    }
  }

  const moveItem = async (index: number, delta: number) => {
    const ids = section.items.map((item) => item.id)
    const [moved] = ids.splice(index, 1)
    ids.splice(index + delta, 0, moved)
    try {
      onSaved(await api<AdminHomeSection>(`/home/sections/${section.id}/items/order`, { method: 'PATCH', body: { ids } }))
    } catch (caught) {
      toast(errorText(caught), 'error')
    }
  }

  const removeItem = async (item: AdminHomeItem) => {
    const label = config.items?.label.toLowerCase() ?? 'item'
    if (!(await confirm({ title: `Delete this ${label}?`, message: 'Its texts and pictures are deleted.', confirmLabel: 'Delete', danger: true }))) return
    try {
      onSaved(await api<AdminHomeSection>(`/home/items/${item.id}`, { method: 'DELETE' }))
      toast('Deleted.')
    } catch (caught) {
      toast(errorText(caught), 'error')
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {(config.fields.length > 0 || config.sectionImage) && (
        <div className={cx('grid gap-6', config.sectionImage && 'md:grid-cols-[minmax(0,1fr)_220px]')}>
          {config.fields.length > 0 && (
            <div className="flex flex-col gap-4">
              <Fields fields={config.fields} labels={config.labels} values={values} onChange={setValues} lists={lists} idPrefix={`s${section.id}`} />
              <div>
                <Button variant="primary" onClick={() => void save()} loading={saving} disabled={!dirty}>
                  {dirty ? 'Save section' : 'Saved'}
                </Button>
              </div>
            </div>
          )}
          {config.sectionImage && (
            <ImagePicker
              label={config.sectionImage}
              url={section.image?.url}
              hint="Tall pictures look best. Large files are resized automatically."
              onUpload={async (file) => {
                const form = new FormData()
                form.append('image', file)
                onSaved(await apiUpload<AdminHomeSection>(`/home/sections/${section.id}/image`, form))
                toast('Picture saved.')
              }}
              onRemove={async () => onSaved(await api<AdminHomeSection>(`/home/sections/${section.id}/image`, { method: 'DELETE' }))}
            />
          )}
        </div>
      )}

      {config.items && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[13px] font-medium text-stone-700">
              {config.items.label}s ({section.items.length})
            </p>
            <Button size="sm" icon="plus" onClick={() => void addItem()}>
              Add {config.items.label.toLowerCase()}
            </Button>
          </div>
          {config.items.help && <p className="mb-2 text-xs text-stone-500">{config.items.help}</p>}
          <ul className="divide-y divide-stone-100 rounded-md border border-stone-200">
            {section.items.length === 0 && <li className="px-4 py-6 text-center text-[13px] text-stone-500">No {config.items.label.toLowerCase()}s yet.</li>}
            {section.items.map((item, index) => (
              <li key={item.id}>
                <div className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-2 sm:py-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:order-2">
                    {item.image && <img src={item.image.url} alt="" className="h-10 w-8 flex-none rounded object-cover" />}
                    <button className="min-w-0 flex-1 text-left" onClick={() => setItemOpen(itemOpen === item.id ? null : item.id)}>
                      <span className="block truncate text-sm font-medium text-stone-900">{item.title || item.category?.name || item.collection?.name || `Untitled ${config.items!.label.toLowerCase()}`}</span>
                      <span className="block truncate text-xs text-stone-500">{item.eyebrow || item.linkUrl || (item.collection ? `Collection: ${item.collection.name}` : item.category ? `Category: ${item.category.name}` : '')}</span>
                    </button>
                    {!item.isActive && <Badge tone="amber">Hidden</Badge>}
                  </div>
                  <div className="flex items-center justify-between border-t border-stone-100 pt-1.5 sm:contents">
                    <span className="flex sm:order-1">
                      <IconButton label="Move up" icon="up" disabled={index === 0} onClick={() => void moveItem(index, -1)} />
                      <IconButton label="Move down" icon="down" disabled={index === section.items.length - 1} onClick={() => void moveItem(index, 1)} />
                    </span>
                    <span className="flex items-center sm:order-3">
                      <IconButton label={itemOpen === item.id ? 'Close' : 'Edit'} icon={itemOpen === item.id ? 'up' : 'edit'} onClick={() => setItemOpen(itemOpen === item.id ? null : item.id)} />
                      <IconButton label="Delete" icon="trash" onClick={() => void removeItem(item)} />
                    </span>
                  </div>
                </div>
                {itemOpen === item.id && <ItemEditor item={item} config={config.items!} lists={lists} onSaved={onSaved} />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function ItemEditor({ item, config, lists, onSaved }: { item: AdminHomeItem; config: NonNullable<TypeConfig['items']>; lists: Lists; onSaved: (section: AdminHomeSection) => void }) {
  const { toast } = useUi()
  const [values, setValues] = useState<Values>(() => toValues(item))
  const [isActive, setIsActive] = useState(item.isActive)
  const [saving, setSaving] = useState(false)
  const dirty = isActive !== item.isActive || config.fields.some((key) => values[key] !== toValues(item)[key])

  const save = async () => {
    const error = linkError(values)
    if (error) return toast(error, 'error')
    setSaving(true)
    try {
      onSaved(await api<AdminHomeSection>(`/home/items/${item.id}`, { method: 'PATCH', body: { ...toBody(values, config.fields), isActive } }))
      toast('Saved.')
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setSaving(false)
    }
  }

  const upload = (slot: Slot) => async (file: File) => {
    const form = new FormData()
    form.append('image', file)
    onSaved(await apiUpload<AdminHomeSection>(`/home/items/${item.id}/images/${slot}`, form))
    toast('Picture saved.')
  }
  const clear = (slot: Slot) => async () => onSaved(await api<AdminHomeSection>(`/home/items/${item.id}/images/${slot}`, { method: 'DELETE' }))

  return (
    <div className="border-t border-stone-100 bg-stone-50/60 px-4 py-4">
      <div className={cx('grid gap-6', config.images && (config.images.length > 1 ? 'lg:grid-cols-[minmax(0,1fr)_340px]' : 'md:grid-cols-[minmax(0,1fr)_180px]'))}>
        <div className="flex flex-col gap-4">
          <Fields fields={config.fields} labels={config.labels} values={values} onChange={setValues} lists={lists} idPrefix={`i${item.id}`} />
          <Toggle checked={isActive} onChange={setIsActive} label="Visible on the website" />
          <div>
            <Button variant="primary" size="sm" onClick={() => void save()} loading={saving} disabled={!dirty}>
              {dirty ? 'Save' : 'Saved'}
            </Button>
          </div>
        </div>
        {config.images && (
          <div className={cx('grid gap-4', config.images.length > 1 && 'sm:grid-cols-2')}>
            <ImagePicker label={config.images.length > 1 ? 'Left picture' : 'Picture'} url={item.image?.url} onUpload={upload('primary')} onRemove={clear('primary')} />
            {config.images.includes('secondary') && <ImagePicker label="Right picture (optional)" url={item.secondaryImage?.url} onUpload={upload('secondary')} onRemove={clear('secondary')} />}
          </div>
        )}
      </div>
    </div>
  )
}

function Fields({ fields, labels, values, onChange, lists, idPrefix }: { fields: FieldKey[]; labels?: Partial<Record<FieldKey, string>>; values: Values; onChange: (values: Values) => void; lists: Lists; idPrefix: string }) {
  const set = (key: FieldKey) => (value: string) => onChange({ ...values, [key]: value })
  const label = (key: FieldKey) => labels?.[key] ?? FIELD_LABEL[key]
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((key) => {
        const id = `${idPrefix}-${key}`
        if (key === 'body')
          return (
            <Field key={key} label={label(key)} htmlFor={id} className="sm:col-span-2" hint="Leave an empty line between paragraphs.">
              <Textarea id={id} rows={4} maxLength={2000} value={values.body} onChange={(event) => set('body')(event.target.value)} />
            </Field>
          )
        if (key === 'eyebrow' && label(key) === 'Icon')
          return (
            <Field key={key} label="Icon" htmlFor={id}>
              <Select id={id} value={values.eyebrow} onChange={(event) => set('eyebrow')(event.target.value)}>
                {ICONS.map((icon) => (
                  <option key={icon.value} value={icon.value}>
                    {icon.label}
                  </option>
                ))}
              </Select>
            </Field>
          )
        if (key === 'categoryId')
          return (
            <Field key={key} label={label(key)} htmlFor={id} hint={fields.includes('collectionId') ? 'Used when no collection is chosen.' : undefined}>
              <Select id={id} value={values.categoryId} onChange={(event) => set('categoryId')(event.target.value)}>
                <option value="">None</option>
                {lists.categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </Field>
          )
        if (key === 'collectionId')
          return (
            <Field key={key} label={label(key)} htmlFor={id} hint="Manage collections under Catalogue › Collections.">
              <Select id={id} value={values.collectionId} onChange={(event) => set('collectionId')(event.target.value)}>
                <option value="">None</option>
                {lists.collections.map((collection) => (
                  <option key={collection.id} value={collection.id}>
                    {collection.name}
                    {collection.isActive ? '' : ' (hidden)'}
                  </option>
                ))}
              </Select>
            </Field>
          )
        if (key === 'linkUrl') return <LinkField key={key} id={id} label={label(key)} value={values.linkUrl} onChange={set('linkUrl')} lists={lists} error={linkError(values)} />
        return (
          <Field key={key} label={label(key)} htmlFor={id}>
            <Input id={id} maxLength={key === 'title' ? 200 : key === 'eyebrow' ? 100 : 80} value={values[key]} onChange={(event) => set(key)(event.target.value)} />
          </Field>
        )
      })}
    </div>
  )
}

function LinkField({ id, label, value, onChange, lists, error }: { id: string; label: string; value: string; onChange: (value: string) => void; lists: Lists; error?: string }) {
  const options = [
    { value: '/shop', label: 'All fragrances' },
    { value: '/#gift', label: 'Gift section on the home page' },
    ...lists.categories.map((category) => ({ value: `/shop?category=${category.slug}`, label: `Category: ${category.name}` })),
    ...lists.collections.map((collection) => ({ value: `/shop?collection=${collection.slug}`, label: `Collection: ${collection.name}` })),
  ]
  const [picked, setPicked] = useState('')
  useEffect(() => setPicked(options.some((option) => option.value === value) ? value : ''), [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Field label={label} htmlFor={id} error={error} hint="Pick a page or type an address (e.g. https://instagram.com/…).">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Select aria-label="Choose a page" value={picked} onChange={(event) => event.target.value && onChange(event.target.value)} className="w-full sm:w-44 sm:flex-none">
          <option value="">Choose a page…</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
        <Input id={id} value={value} placeholder="/shop" onChange={(event) => onChange(event.target.value)} />
      </div>
    </Field>
  )
}

// ───────────── Top bar messages

function Announcements({ list, onChange }: { list: AdminAnnouncement[]; onChange: (list: AdminAnnouncement[]) => void }) {
  const { toast, confirm } = useUi()
  const [text, setText] = useState('')
  const [adding, setAdding] = useState(false)

  const add = async () => {
    if (!text.trim()) return
    setAdding(true)
    try {
      const created = await api<AdminAnnouncement>('/home/announcements', { method: 'POST', body: { text: text.trim() } })
      onChange([...list, created])
      setText('')
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setAdding(false)
    }
  }

  return (
    <Card title="Top bar messages" description="Short lines that rotate in the bar above the logo.">
      <ul className="flex flex-col gap-2">
        {list.map((item) => (
          <AnnouncementRow
            key={item.id}
            item={item}
            onSaved={(updated) => onChange(list.map((entry) => (entry.id === updated.id ? updated : entry)))}
            onDelete={async () => {
              if (!(await confirm({ title: 'Delete this message?', message: item.text, confirmLabel: 'Delete', danger: true }))) return
              try {
                await api(`/home/announcements/${item.id}`, { method: 'DELETE' })
                onChange(list.filter((entry) => entry.id !== item.id))
              } catch (caught) {
                toast(errorText(caught), 'error')
              }
            }}
          />
        ))}
      </ul>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Input placeholder="New message, e.g. Free gift label on every order" maxLength={200} value={text} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && void add()} aria-label="New message" />
        <Button onClick={() => void add()} loading={adding} disabled={!text.trim()} className="w-full sm:w-auto">
          Add
        </Button>
      </div>
    </Card>
  )
}

function AnnouncementRow({ item, onSaved, onDelete }: { item: AdminAnnouncement; onSaved: (item: AdminAnnouncement) => void; onDelete: () => void }) {
  const { toast } = useUi()
  const [text, setText] = useState(item.text)
  const [linkUrl, setLinkUrl] = useState(item.linkUrl ?? '')
  const dirty = text !== item.text || linkUrl !== (item.linkUrl ?? '')

  const save = async (patch: Partial<AdminAnnouncement>) => {
    if (patch.linkUrl && !SAFE_LINK.test(patch.linkUrl)) return toast('Links start with “/” or https://.', 'error')
    try {
      onSaved(await api<AdminAnnouncement>(`/home/announcements/${item.id}`, { method: 'PATCH', body: patch }))
      toast('Saved.')
    } catch (caught) {
      toast(errorText(caught), 'error')
    }
  }

  return (
    <li className="flex flex-col gap-2 rounded-xl border border-stone-200 p-3 sm:flex-row sm:items-center sm:rounded-none sm:border-0 sm:p-0">
      <Input value={text} maxLength={200} onChange={(event) => setText(event.target.value)} aria-label="Message" className="sm:flex-[2]" />
      <Input value={linkUrl} placeholder="Link (optional)" onChange={(event) => setLinkUrl(event.target.value)} aria-label="Link" className="sm:flex-1" />
      <div className="flex items-center justify-between gap-2 pt-1 sm:contents">
        <Toggle checked={item.isActive} onChange={(isActive) => void save({ isActive })} label="" />
        <div className="flex items-center gap-1 sm:contents">
          <Button size="sm" variant={dirty ? 'primary' : 'ghost'} disabled={!dirty || !text.trim()} onClick={() => void save({ text: text.trim(), linkUrl: linkUrl.trim() || null })}>
            Save
          </Button>
          <IconButton label="Delete message" icon="trash" onClick={onDelete} />
        </div>
      </div>
    </li>
  )
}
