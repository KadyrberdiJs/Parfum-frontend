import { useState } from 'react'
import { api, ApiError } from '../../lib/api'
import type { AdminCategory } from '../types'
import { Button, Card, EMPTY_TRIO, EmptyState, errorText, ErrorNote, Field, IconButton, Input, Loading, Modal, PageHeader, Select, slugify, TranslatedField, trio, trioBody, useApi, useUi, type Trio } from '../ui'
import { useT } from '../i18n'

type Draft = { id?: number; name: Trio; slug: string; description: Trio; parentId: string }
const EMPTY: Draft = { name: EMPTY_TRIO, slug: '', description: EMPTY_TRIO, parentId: '' }
const toDraft = (category: AdminCategory): Draft => ({ id: category.id, name: trio(category, 'name'), slug: category.slug, description: trio(category, 'description'), parentId: category.parentId ? String(category.parentId) : '' })

export function CategoriesPage() {
  const a = useT()
  const { data, error, loading, reload } = useApi<AdminCategory[]>('/categories?limit=100')
  const { toast, confirm } = useUi()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [slugTouched, setSlugTouched] = useState(false)

  const rows = (data ?? []).flatMap((category) => [{ ...category, depth: 0 }, ...(category.children ?? []).map((child) => ({ ...child, depth: 1 }))])

  const save = async () => {
    if (!draft) return
    if (draft.name.en.trim().length < 2) return toast(a('Enter a category name (English).'), 'error')
    if (!draft.slug) return toast(a('Enter a web address.'), 'error')
    setSaving(true)
    const body = { ...trioBody('name', draft.name), slug: draft.slug, ...trioBody('description', draft.description), parentId: draft.parentId ? Number(draft.parentId) : draft.id ? null : undefined }
    try {
      await api(draft.id ? `/categories/${draft.id}` : '/categories', { method: draft.id ? 'PATCH' : 'POST', body })
      toast(draft.id ? a('Category saved.') : a('Category added.'))
      setDraft(null)
      reload()
    } catch (caught) {
      toast(caught instanceof ApiError && caught.status === 409 ? a('That web address is already used.') : errorText(caught), 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (category: AdminCategory) => {
    if (!(await confirm({ title: a('Delete {name}?', { name: category.name }), message: a('Only empty categories can be deleted. Move its products to another category first.'), confirmLabel: a('Delete'), danger: true }))) return
    try {
      await api(`/categories/${category.id}`, { method: 'DELETE' })
      toast(a('Category deleted.'))
      reload()
    } catch (caught) {
      toast(caught instanceof ApiError && caught.status === 409 ? a('This category still has products.') : errorText(caught), 'error')
    }
  }

  const open = (value: Draft) => {
    setSlugTouched(!!value.id)
    setDraft(value)
  }

  return (
    <>
      <PageHeader title={a('Categories')} description={a('The main way customers browse: Women, Men, Unisex. Each product belongs to one category.')} actions={<Button variant="primary" icon="plus" onClick={() => open(EMPTY)}>{a('New category')}</Button>} />
      {error && <ErrorNote message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <Card padded={false}>
          {rows.length === 0 ? (
            <EmptyState title={a('No categories yet')} action={<Button variant="primary" onClick={() => open(EMPTY)}>{a('New category')}</Button>} />
          ) : (
            <ul className="divide-y divide-stone-100">
              {rows.map((category) => (
                <li key={category.id} className="flex items-center gap-2 px-4 py-3 sm:gap-3 sm:px-5">
                  <button
                    type="button"
                    onClick={() => open(toDraft(category))}
                    className="min-w-0 flex-1 text-left"
                    style={{ paddingLeft: category.depth * 16 }}
                  >
                    <p className="truncate font-medium text-stone-900">{category.name}</p>
                    <p className="truncate text-xs text-stone-500">/shop?category={category.slug}{category.description ? ` · ${category.description}` : ''}</p>
                  </button>
                  <div className="flex flex-none items-center">
                    <IconButton label={a('Edit {name}', { name: category.name })} icon="edit" onClick={() => open(toDraft(category))} />
                    <IconButton label={a('Delete {name}', { name: category.name })} icon="trash" onClick={() => void remove(category)} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      <Modal
        open={!!draft}
        title={draft?.id ? a('Edit category') : a('New category')}
        onClose={() => setDraft(null)}
        footer={
          <>
            <Button onClick={() => setDraft(null)}>{a('Cancel')}</Button>
            <Button variant="primary" loading={saving} onClick={() => void save()}>
              {a('Save')}
            </Button>
          </>
        }
      >
        {draft && (
          <div className="flex flex-col gap-4">
            <TranslatedField label={a('Name')} id="c-name" maxLength={100} value={draft.name} onChange={(name) => setDraft({ ...draft, name, slug: slugTouched ? draft.slug : slugify(name.en) })} />
            <Field label={a('Web address')} htmlFor="c-slug" hint={a('Used in links: {path}', { path: `/shop?category=${draft.slug || 'women'}` })}>
              <Input id="c-slug" value={draft.slug} onChange={(event) => {
                setSlugTouched(true)
                setDraft({ ...draft, slug: slugify(event.target.value) })
              }} />
            </Field>
            <TranslatedField label={a('Description')} id="c-desc" multiline maxLength={500} hint={a('Shown under the title on the shop page.')} value={draft.description} onChange={(description) => setDraft({ ...draft, description })} />
            <Field label={a('Inside another category')} htmlFor="c-parent" hint={a('Optional. Leave empty for a main category.')}>
              <Select id="c-parent" value={draft.parentId} onChange={(event) => setDraft({ ...draft, parentId: event.target.value })}>
                <option value="">{a('None — main category')}</option>
                {(data ?? []).filter((category) => category.id !== draft.id).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        )}
      </Modal>
    </>
  )
}
