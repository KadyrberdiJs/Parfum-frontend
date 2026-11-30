import { useEffect, useState } from 'react'
import { Icon } from '../../components/Icon'
import { api, apiUpload } from '../../lib/api'
import { cardSrc } from '../../lib/images'
import type { HomeSectionType } from '../../lib/types'
import type { AdminCategory, AdminCollection, AdminHomeItem, AdminHomeSection, HomeManage } from '../types'
import { Badge, Button, Card, cx, errorText, ErrorNote, Field, IconButton, ImagePicker, Input, Loading, Modal, PageHeader, Select, Toggle, TranslatedField, useApi, useUi, type Trio } from '../ui'
import { useT, type AdminKey, type AdminT } from '../i18n'

type FieldKey = 'eyebrow' | 'title' | 'body' | 'linkLabel' | 'linkUrl' | 'categoryId' | 'collectionId'
type Slot = 'primary' | 'secondary'

// Texts are admin text keys, shown with a(…). Each item type spells out its own phrases so they translate.
type ItemWords = { title: AdminKey; add: AdminKey; none: AdminKey; untitled: AdminKey; remove: AdminKey; count: AdminKey }
type TypeConfig = {
  label: AdminKey
  help: AdminKey
  fields: FieldKey[]
  sectionImage?: AdminKey
  labels?: Partial<Record<FieldKey, AdminKey>>
  items?: { words: ItemWords; fields: FieldKey[]; images?: Slot[]; labels?: Partial<Record<FieldKey, AdminKey>>; help?: AdminKey }
}

const SLIDES: ItemWords = { title: 'Slides ({n})', add: 'Add slide', none: 'No slides yet.', untitled: 'Untitled slide', remove: 'Delete this slide?', count: '{n} {n|slide|slides}' }
const TABS: ItemWords = { title: 'Tabs ({n})', add: 'Add tab', none: 'No tabs yet.', untitled: 'Untitled tab', remove: 'Delete this tab?', count: '{n} {n|tab|tabs}' }
const TILES: ItemWords = { title: 'Tiles ({n})', add: 'Add tile', none: 'No tiles yet.', untitled: 'Untitled tile', remove: 'Delete this tile?', count: '{n} {n|tile|tiles}' }
const HIGHLIGHTS: ItemWords = { title: 'Highlights ({n})', add: 'Add highlight', none: 'No highlights yet.', untitled: 'Untitled highlight', remove: 'Delete this highlight?', count: '{n} {n|highlight|highlights}' }

const TYPES: Record<HomeSectionType, TypeConfig> = {
  HERO: {
    label: 'Hero slideshow',
    help: 'Large pictures at the very top. Slides change every few seconds; each can show one or two pictures side by side.',
    fields: [],
    items: { words: SLIDES, fields: ['eyebrow', 'title', 'linkLabel', 'linkUrl'], images: ['primary', 'secondary'], help: 'Use tall pictures; on phones only the first picture is shown.' },
  },
  PRODUCT_TABS: {
    label: 'Products in tabs',
    help: 'A short text and tabs (e.g. Women / Men / Unisex). Each tab shows four fragrances from its category or collection.',
    fields: ['body'],
    labels: { body: 'Introduction text' },
    items: { words: TABS, fields: ['title', 'categoryId', 'collectionId'], labels: { title: 'Tab name' } },
  },
  TILES: {
    label: 'Picture tiles',
    help: 'Three tall pictures in a row, each with a short title and a link.',
    fields: [],
    items: { words: TILES, fields: ['eyebrow', 'title', 'linkLabel', 'linkUrl'], images: ['primary'] },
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
    items: { words: HIGHLIGHTS, fields: ['eyebrow', 'title', 'body', 'linkLabel', 'linkUrl'], labels: { eyebrow: 'Icon', body: 'Text' } },
  },
}

const FIELD_LABEL: Record<FieldKey, AdminKey> = {
  eyebrow: 'Small text above the title',
  title: 'Title',
  body: 'Text',
  linkLabel: 'Link text',
  linkUrl: 'Link to',
  categoryId: 'Category',
  collectionId: 'Collection',
}

const ICONS: Array<{ value: string; label: AdminKey }> = [
  { value: '', label: 'No icon' },
  { value: 'refill', label: 'Bottle' },
  { value: 'phone', label: 'Phone' },
  { value: 'gift', label: 'Gift' },
  { value: 'truck', label: 'Delivery' },
  { value: 'instagram', label: 'Instagram' },
]

// Texts that have Turkmen and Russian versions (eyebrowTk, titleRu…); the service icon is not one of them.
const TRANSLATED = ['eyebrow', 'title', 'body', 'linkLabel'] as const
type TextKey = (typeof TRANSLATED)[number]
type Values = Record<FieldKey | `${TextKey}Tk` | `${TextKey}Ru`, string>
const isText = (key: FieldKey): key is TextKey => (TRANSLATED as readonly string[]).includes(key)
type Lists = { categories: AdminCategory[]; collections: AdminCollection[] }

const SAFE_LINK = /^(\/(?!\/)\S*|https?:\/\/\S+)$/

function toValues(source: object): Values {
  const record = source as Record<string, unknown>
  const value = (key: string) => (record[key] === null || record[key] === undefined ? '' : String(record[key]))
  const values = { linkUrl: value('linkUrl'), categoryId: value('categoryId'), collectionId: value('collectionId') } as Values
  for (const key of TRANSLATED) {
    values[key] = value(key)
    values[`${key}Tk`] = value(`${key}Tk`)
    values[`${key}Ru`] = value(`${key}Ru`)
  }
  return values
}

const sameValues = (a: Values, b: Values, fields: FieldKey[]) =>
  fields.every((key) => a[key] === b[key] && (!isText(key) || (a[`${key}Tk`] === b[`${key}Tk`] && a[`${key}Ru`] === b[`${key}Ru`])))

function toBody(values: Values, fields: FieldKey[]) {
  const body: Record<string, string | number | null> = {}
  for (const key of fields) {
    const raw = values[key].trim()
    body[key] = key === 'categoryId' || key === 'collectionId' ? (raw ? Number(raw) : null) : raw || null
    if (isText(key)) {
      body[`${key}Tk`] = values[`${key}Tk`].trim() || null
      body[`${key}Ru`] = values[`${key}Ru`].trim() || null
    }
  }
  return body
}

function linkError(values: Values, a: AdminT) {
  return values.linkUrl.trim() && !SAFE_LINK.test(values.linkUrl.trim()) ? a('Start with “/” for a page of this site, or https:// for another site.') : undefined
}

export function LandingPage() {
  const a = useT()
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
    if (!(await confirm({ title: a('Delete “{name}”?', { name: section.title || a(TYPES[section.type].label) }), message: a('Its texts, items and pictures are deleted. To keep it for later, switch it off instead.'), confirmLabel: a('Delete section'), danger: true }))) return
    try {
      await api(`/home/sections/${section.id}`, { method: 'DELETE' })
      page.setData((data) => (data ? { ...data, sections: data.sections.filter((item) => item.id !== section.id) } : data))
      toast(a('Section deleted.'))
    } catch (caught) {
      toast(errorText(caught), 'error')
    }
  }

  const toggleSection = async (section: AdminHomeSection, isActive: boolean) => {
    try {
      replaceSection(await api<AdminHomeSection>(`/home/sections/${section.id}`, { method: 'PATCH', body: { isActive } }))
      toast(isActive ? a('Section is visible on the website.') : a('Section hidden.'))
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
      toast(a('Section added at the bottom, hidden until you switch it on.'))
    } catch (caught) {
      toast(errorText(caught), 'error')
    }
  }

  if (page.error) return <ErrorNote message={page.error} onRetry={page.reload} />
  if (!page.data) return <Loading />

  return (
    <>
      <PageHeader
        title={a('Landing page')}
        description={a('Everything on the home page below the menu, in the order shown here. Changes are live as soon as you save.')}
        actions={
          <>
            <a href="/" target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-md px-3 text-sm text-stone-600 hover:bg-stone-100">
              <Icon name="external" size={16} /> View website
            </a>
            <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>
              {a('Add section')}
            </Button>
          </>
        }
      />


      <h2 className="mb-3 mt-8 text-[13px] font-medium uppercase tracking-wider text-stone-400">{a('Sections, top to bottom')}</h2>
      <div className="flex flex-col gap-3">
        {page.data.sections.map((section, index) => {
          const config = TYPES[section.type]
          const open = openId === section.id
          return (
            <section key={section.id} className={cx('rounded-xl border bg-white sm:rounded-lg', open ? 'border-stone-300 shadow-sm' : 'border-stone-200/90')}>
              <header className="flex flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-3 sm:py-3">
                <button className="order-1 min-w-0 flex-1 text-left sm:order-2" onClick={() => setOpenId(open ? null : section.id)} aria-expanded={open}>
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-stone-900">{section.title || firstItemTitle(section) || a(config.label)}</span>
                    <Badge tone="neutral">{a(config.label)}</Badge>
                    {!section.isActive && <Badge tone="amber">{a('Hidden')}</Badge>}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-stone-500">{summary(section, a)}</span>
                </button>
                <div className="order-2 flex items-center justify-between gap-2 border-t border-stone-100 pt-2 sm:contents">
                  <span className="flex sm:order-1 sm:flex-col">
                    <IconButton label={a('Move up')} icon="up" disabled={index === 0} onClick={() => void moveSection(index, -1)} />
                    <IconButton label={a('Move down')} icon="down" disabled={index === page.data!.sections.length - 1} onClick={() => void moveSection(index, 1)} />
                  </span>
                  <span className="flex items-center gap-2 sm:order-3">
                    <Toggle checked={section.isActive} onChange={(value) => void toggleSection(section, value)} label="" />
                    <IconButton label={open ? a('Close') : a('Edit')} icon={open ? 'up' : 'edit'} onClick={() => setOpenId(open ? null : section.id)} />
                  </span>
                </div>
              </header>
              {open && (
                <div className="border-t border-stone-100 px-4 pb-5 pt-4 sm:px-6">
                  <p className="mb-5 rounded-md bg-stone-50 px-3 py-2 text-[13px] text-stone-600">{a(config.help)}</p>
                  <SectionEditor section={section} config={config} lists={lists} onSaved={replaceSection} />
                  <div className="mt-6 flex justify-end border-t border-stone-100 pt-4">
                    <Button variant="danger" size="sm" icon="trash" onClick={() => void removeSection(section)}>
                      {a('Delete section')}
                    </Button>
                  </div>
                </div>
              )}
            </section>
          )
        })}
        {page.data.sections.length === 0 && (
          <Card>
            <p className="text-center text-sm text-stone-500">{a('The landing page is empty. Add a hero slideshow to start.')}</p>
          </Card>
        )}
      </div>

      <Modal open={adding} title={a('Add a section')} description={a('It is added at the bottom and stays hidden until you switch it on.')} onClose={() => setAdding(false)} wide>
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(TYPES) as HomeSectionType[]).map((type) => (
            <button key={type} onClick={() => void addSection(type)} className="rounded-lg border border-stone-200 p-4 text-left hover:border-brand-500 hover:bg-brand-50/40">
              <p className="font-medium">{a(TYPES[type].label)}</p>
              <p className="mt-1 text-[13px] text-stone-500">{a(TYPES[type].help)}</p>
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

function summary(section: AdminHomeSection, a: AdminT) {
  const config = TYPES[section.type]
  if (config.items) return a(config.items.words.count, { n: section.items.length })
  if (section.type === 'FEATURED')
    return section.collection
      ? a('Shows the “{name}” collection', { name: section.collection.name })
      : section.category
        ? a('Shows {name}', { name: section.category.name })
        : a('Choose a collection to fill the carousel')
  return section.image ? a('With picture') : a('No picture yet')
}

// ───────────── Section and item forms

function SectionEditor({ section, config, lists, onSaved }: { section: AdminHomeSection; config: TypeConfig; lists: Lists; onSaved: (section: AdminHomeSection) => void }) {
  const a = useT()
  const { toast, confirm } = useUi()
  const [values, setValues] = useState<Values>(() => toValues(section))
  const [saving, setSaving] = useState(false)
  const [itemOpen, setItemOpen] = useState<number | null>(null)
  const dirty = !sameValues(values, toValues(section), config.fields)

  const save = async () => {
    const error = linkError(values, a)
    if (error) return toast(error, 'error')
    setSaving(true)
    try {
      onSaved(await api<AdminHomeSection>(`/home/sections/${section.id}`, { method: 'PATCH', body: toBody(values, config.fields) }))
      toast(a('Section saved.'))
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
    if (!(await confirm({ title: config.items ? a(config.items.words.remove) : a('Delete'), message: a('Its texts and pictures are deleted.'), confirmLabel: a('Delete'), danger: true }))) return
    try {
      onSaved(await api<AdminHomeSection>(`/home/items/${item.id}`, { method: 'DELETE' }))
      toast(a('Deleted.'))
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
                  {dirty ? a('Save section') : a('Saved')}
                </Button>
              </div>
            </div>
          )}
          {config.sectionImage && (
            <ImagePicker
              label={a(config.sectionImage)}
              url={section.image?.url}
              hint={a('Tall pictures look best. Large files are resized automatically.')}
              onUpload={async (file) => {
                const form = new FormData()
                form.append('image', file)
                onSaved(await apiUpload<AdminHomeSection>(`/home/sections/${section.id}/image`, form))
                toast(a('Picture saved.'))
              }}
              onRemove={async () => onSaved(await api<AdminHomeSection>(`/home/sections/${section.id}/image`, { method: 'DELETE' }))}
            />
          )}
        </div>
      )}

      {config.items && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[13px] font-medium text-stone-700">{a(config.items.words.title, { n: section.items.length })}</p>
            <Button size="sm" icon="plus" onClick={() => void addItem()}>
              {a(config.items.words.add)}
            </Button>
          </div>
          {config.items.help && <p className="mb-2 text-xs text-stone-500">{a(config.items.help)}</p>}
          <ul className="divide-y divide-stone-100 rounded-md border border-stone-200">
            {section.items.length === 0 && <li className="px-4 py-6 text-center text-[13px] text-stone-500">{a(config.items.words.none)}</li>}
            {section.items.map((item, index) => (
              <li key={item.id}>
                <div className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-2 sm:py-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:order-2">
                    {item.image && <img src={cardSrc(item.image)} alt="" className="h-10 w-8 flex-none rounded object-cover" />}
                    <button className="min-w-0 flex-1 text-left" onClick={() => setItemOpen(itemOpen === item.id ? null : item.id)}>
                      <span className="block truncate text-sm font-medium text-stone-900">{item.title || item.category?.name || item.collection?.name || a(config.items!.words.untitled)}</span>
                      <span className="block truncate text-xs text-stone-500">{item.eyebrow || item.linkUrl || (item.collection ? `${a('Collection')}: ${item.collection.name}` : item.category ? `${a('Category')}: ${item.category.name}` : '')}</span>
                    </button>
                    {!item.isActive && <Badge tone="amber">{a('Hidden')}</Badge>}
                  </div>
                  <div className="flex items-center justify-between border-t border-stone-100 pt-1.5 sm:contents">
                    <span className="flex sm:order-1">
                      <IconButton label={a('Move up')} icon="up" disabled={index === 0} onClick={() => void moveItem(index, -1)} />
                      <IconButton label={a('Move down')} icon="down" disabled={index === section.items.length - 1} onClick={() => void moveItem(index, 1)} />
                    </span>
                    <span className="flex items-center sm:order-3">
                      <IconButton label={itemOpen === item.id ? a('Close') : a('Edit')} icon={itemOpen === item.id ? 'up' : 'edit'} onClick={() => setItemOpen(itemOpen === item.id ? null : item.id)} />
                      <IconButton label={a('Delete')} icon="trash" onClick={() => void removeItem(item)} />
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
  const a = useT()
  const { toast } = useUi()
  const [values, setValues] = useState<Values>(() => toValues(item))
  const [isActive, setIsActive] = useState(item.isActive)
  const [saving, setSaving] = useState(false)
  const dirty = isActive !== item.isActive || !sameValues(values, toValues(item), config.fields)

  const save = async () => {
    const error = linkError(values, a)
    if (error) return toast(error, 'error')
    setSaving(true)
    try {
      onSaved(await api<AdminHomeSection>(`/home/items/${item.id}`, { method: 'PATCH', body: { ...toBody(values, config.fields), isActive } }))
      toast(a('Saved.'))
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
    toast(a('Picture saved.'))
  }
  const clear = (slot: Slot) => async () => onSaved(await api<AdminHomeSection>(`/home/items/${item.id}/images/${slot}`, { method: 'DELETE' }))

  return (
    <div className="border-t border-stone-100 bg-stone-50/60 px-4 py-4">
      <div className={cx('grid gap-6', config.images && (config.images.length > 1 ? 'lg:grid-cols-[minmax(0,1fr)_340px]' : 'md:grid-cols-[minmax(0,1fr)_180px]'))}>
        <div className="flex flex-col gap-4">
          <Fields fields={config.fields} labels={config.labels} values={values} onChange={setValues} lists={lists} idPrefix={`i${item.id}`} />
          <Toggle checked={isActive} onChange={setIsActive} label={a('Visible on the website')} />
          <div>
            <Button variant="primary" size="sm" onClick={() => void save()} loading={saving} disabled={!dirty}>
              {dirty ? a('Save') : a('Saved')}
            </Button>
          </div>
        </div>
        {config.images && (
          <div className={cx('grid gap-4', config.images.length > 1 && 'sm:grid-cols-2')}>
            <ImagePicker label={config.images.length > 1 ? a('Left picture') : a('Picture')} url={item.image?.url} onUpload={upload('primary')} onRemove={clear('primary')} />
            {config.images.includes('secondary') && <ImagePicker label={a('Right picture (optional)')} url={item.secondaryImage?.url} onUpload={upload('secondary')} onRemove={clear('secondary')} />}
          </div>
        )}
      </div>
    </div>
  )
}

function Fields({ fields, labels, values, onChange, lists, idPrefix }: { fields: FieldKey[]; labels?: Partial<Record<FieldKey, AdminKey>>; values: Values; onChange: (values: Values) => void; lists: Lists; idPrefix: string }) {
  const a = useT()
  const set = (key: FieldKey) => (value: string) => onChange({ ...values, [key]: value })
  const labelKey = (key: FieldKey) => labels?.[key] ?? FIELD_LABEL[key]
  const label = (key: FieldKey) => a(labelKey(key))
  const textOf = (key: TextKey): Trio => ({ en: values[key], tk: values[`${key}Tk`], ru: values[`${key}Ru`] })
  const setText = (key: TextKey) => (value: Trio) => onChange({ ...values, [key]: value.en, [`${key}Tk`]: value.tk, [`${key}Ru`]: value.ru })
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((key) => {
        const id = `${idPrefix}-${key}`
        if (key === 'body')
          return (
            <TranslatedField key={key} label={label(key)} id={id} className="sm:col-span-2" multiline rows={4} maxLength={2000} hint={a('Leave an empty line between paragraphs.')} value={textOf('body')} onChange={setText('body')} />
          )
        if (key === 'eyebrow' && labelKey(key) === 'Icon')
          return (
            <Field key={key} label={a('Icon')} htmlFor={id}>
              <Select id={id} value={values.eyebrow} onChange={(event) => set('eyebrow')(event.target.value)}>
                {ICONS.map((icon) => (
                  <option key={icon.value} value={icon.value}>
                    {a(icon.label)}
                  </option>
                ))}
              </Select>
            </Field>
          )
        if (key === 'categoryId')
          return (
            <Field key={key} label={label(key)} htmlFor={id} hint={fields.includes('collectionId') ? a('Used when no collection is chosen.') : undefined}>
              <Select id={id} value={values.categoryId} onChange={(event) => set('categoryId')(event.target.value)}>
                <option value="">{a('None')}</option>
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
            <Field key={key} label={label(key)} htmlFor={id} hint={a('Manage collections under Catalogue › Collections.')}>
              <Select id={id} value={values.collectionId} onChange={(event) => set('collectionId')(event.target.value)}>
                <option value="">{a('None')}</option>
                {lists.collections.map((collection) => (
                  <option key={collection.id} value={collection.id}>
                    {collection.name}
                    {collection.isActive ? '' : ' (hidden)'}
                  </option>
                ))}
              </Select>
            </Field>
          )
        if (key === 'linkUrl') return <LinkField key={key} id={id} label={label(key)} value={values.linkUrl} onChange={set('linkUrl')} lists={lists} error={linkError(values, a)} />
        return (
          isText(key) ? (
            <TranslatedField key={key} label={label(key)} id={id} maxLength={key === 'title' ? 200 : key === 'eyebrow' ? 100 : 80} value={textOf(key)} onChange={setText(key)} />
          ) : (
            <Field key={key} label={label(key)} htmlFor={id}>
              <Input id={id} value={values[key]} onChange={(event) => set(key)(event.target.value)} />
            </Field>
          )
        )
      })}
    </div>
  )
}

function LinkField({ id, label, value, onChange, lists, error }: { id: string; label: string; value: string; onChange: (value: string) => void; lists: Lists; error?: string }) {
  const a = useT()
  const options = [
    { value: '/shop', label: a('All fragrances') },
    { value: '/#gift', label: a('Gift section on the home page') },
    ...lists.categories.map((category) => ({ value: `/shop?category=${category.slug}`, label: `${a('Category')}: ${category.name}` })),
    ...lists.collections.map((collection) => ({ value: `/shop?collection=${collection.slug}`, label: `${a('Collection')}: ${collection.name}` })),
  ]
  const [picked, setPicked] = useState('')
  useEffect(() => setPicked(options.some((option) => option.value === value) ? value : ''), [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Field label={label} htmlFor={id} error={error} hint={a('Pick a page or type an address (e.g. https://instagram.com/…).')}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Select aria-label={a('Choose a page')} value={picked} onChange={(event) => event.target.value && onChange(event.target.value)} className="w-full sm:w-44 sm:flex-none">
          <option value="">{a('Choose a page…')}</option>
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
