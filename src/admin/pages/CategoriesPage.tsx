import { useState } from 'react'
import { api, ApiError } from '../../lib/api'
import type { AdminCategory } from '../types'
import { Button, Card, EmptyState, errorText, ErrorNote, Field, IconButton, Input, Loading, Modal, PageHeader, Select, slugify, Textarea, useApi, useUi } from '../ui'

type Draft = { id?: number; name: string; slug: string; description: string; parentId: string }
const EMPTY: Draft = { name: '', slug: '', description: '', parentId: '' }

export function CategoriesPage() {
  const { data, error, loading, reload } = useApi<AdminCategory[]>('/categories?limit=100')
  const { toast, confirm } = useUi()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [slugTouched, setSlugTouched] = useState(false)

  const rows = (data ?? []).flatMap((category) => [{ ...category, depth: 0 }, ...(category.children ?? []).map((child) => ({ ...child, depth: 1 }))])

  const save = async () => {
    if (!draft) return
    if (draft.name.trim().length < 2) return toast('Enter a category name.', 'error')
    if (!draft.slug) return toast('Enter a web address.', 'error')
    setSaving(true)
    const body = { name: draft.name.trim(), slug: draft.slug, description: draft.description.trim() || (draft.id ? null : undefined), parentId: draft.parentId ? Number(draft.parentId) : draft.id ? null : undefined }
    try {
      await api(draft.id ? `/categories/${draft.id}` : '/categories', { method: draft.id ? 'PATCH' : 'POST', body })
      toast(draft.id ? 'Category saved.' : 'Category added.')
      setDraft(null)
      reload()
    } catch (caught) {
      toast(caught instanceof ApiError && caught.status === 409 ? 'That web address is already used.' : errorText(caught), 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (category: AdminCategory) => {
    if (!(await confirm({ title: `Delete ${category.name}?`, message: 'Only empty categories can be deleted. Move its products to another category first.', confirmLabel: 'Delete', danger: true }))) return
    try {
      await api(`/categories/${category.id}`, { method: 'DELETE' })
      toast('Category deleted.')
      reload()
    } catch (caught) {
      toast(caught instanceof ApiError && caught.status === 409 ? 'This category still has products.' : errorText(caught), 'error')
    }
  }

  const open = (value: Draft) => {
    setSlugTouched(!!value.id)
    setDraft(value)
  }

  return (
    <>
      <PageHeader title="Categories" description="The main way customers browse: Women, Men, Unisex. Each product belongs to one category." actions={<Button variant="primary" icon="plus" onClick={() => open(EMPTY)}>New category</Button>} />
      {error && <ErrorNote message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <Card padded={false}>
          {rows.length === 0 ? (
            <EmptyState title="No categories yet" action={<Button variant="primary" onClick={() => open(EMPTY)}>New category</Button>} />
          ) : (
            <ul className="divide-y divide-stone-100">
              {rows.map((category) => (
                <li key={category.id} className="flex items-center gap-2 px-4 py-3 sm:gap-3 sm:px-5">
                  <button
                    type="button"
                    onClick={() => open({ id: category.id, name: category.name, slug: category.slug, description: category.description ?? '', parentId: category.parentId ? String(category.parentId) : '' })}
                    className="min-w-0 flex-1 text-left"
                    style={{ paddingLeft: category.depth * 16 }}
                  >
                    <p className="truncate font-medium text-stone-900">{category.name}</p>
                    <p className="truncate text-xs text-stone-500">/shop?category={category.slug}{category.description ? ` · ${category.description}` : ''}</p>
                  </button>
                  <div className="flex flex-none items-center">
                    <IconButton label={`Edit ${category.name}`} icon="edit" onClick={() => open({ id: category.id, name: category.name, slug: category.slug, description: category.description ?? '', parentId: category.parentId ? String(category.parentId) : '' })} />
                    <IconButton label={`Delete ${category.name}`} icon="trash" onClick={() => void remove(category)} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      <Modal
        open={!!draft}
        title={draft?.id ? 'Edit category' : 'New category'}
        onClose={() => setDraft(null)}
        footer={
          <>
            <Button onClick={() => setDraft(null)}>Cancel</Button>
            <Button variant="primary" loading={saving} onClick={() => void save()}>
              Save
            </Button>
          </>
        }
      >
        {draft && (
          <div className="flex flex-col gap-4">
            <Field label="Name" htmlFor="c-name">
              <Input id="c-name" autoFocus value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value, slug: slugTouched ? draft.slug : slugify(event.target.value) })} />
            </Field>
            <Field label="Web address" htmlFor="c-slug" hint={`Used in links: /shop?category=${draft.slug || 'women'}`}>
              <Input id="c-slug" value={draft.slug} onChange={(event) => {
                setSlugTouched(true)
                setDraft({ ...draft, slug: slugify(event.target.value) })
              }} />
            </Field>
            <Field label="Description" htmlFor="c-desc" hint="Shown under the title on the shop page.">
              <Textarea id="c-desc" maxLength={500} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
            </Field>
            <Field label="Inside another category" htmlFor="c-parent" hint="Optional. Leave empty for a main category.">
              <Select id="c-parent" value={draft.parentId} onChange={(event) => setDraft({ ...draft, parentId: event.target.value })}>
                <option value="">None — main category</option>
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
