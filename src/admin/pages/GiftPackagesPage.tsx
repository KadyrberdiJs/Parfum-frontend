import { useState } from 'react'
import { api, apiUpload } from '../../lib/api'
import { tmt } from '../format'
import type { AdminGiftPackage } from '../types'
import { Badge, Button, Card, EmptyState, errorText, ErrorNote, Field, ImagePicker, Input, Loading, Modal, PageHeader, Textarea, Toggle, useApi, useUi } from '../ui'

type Draft = { id?: number; name: string; description: string; price: string; position: string; isActive: boolean }

export function GiftPackagesPage() {
  const { data, setData, error, loading, reload } = useApi<AdminGiftPackage[]>('/gift-packages/manage')
  const { toast, confirm } = useUi()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  const current = draft?.id ? data?.find((item) => item.id === draft.id) : undefined
  const replace = (updated: AdminGiftPackage) => setData((list) => list?.map((item) => (item.id === updated.id ? updated : item)) ?? null)

  const save = async () => {
    if (!draft) return
    const price = Number(draft.price)
    if (draft.name.trim().length < 2) return toast('Enter a name.', 'error')
    if (!(price >= 0) || draft.price === '') return toast('Enter the price (0 for free).', 'error')
    setSaving(true)
    try {
      const body = { name: draft.name.trim(), description: draft.description.trim() || (draft.id ? null : undefined), price, position: Number(draft.position) || 0, isActive: draft.isActive }
      const saved = await api<AdminGiftPackage>(draft.id ? `/gift-packages/${draft.id}` : '/gift-packages', { method: draft.id ? 'PATCH' : 'POST', body })
      if (draft.id) {
        replace(saved)
        setDraft(null)
        toast('Gift wrapping saved.')
      } else {
        setData((list) => [...(list ?? []), saved])
        setDraft({ ...draft, id: saved.id })
        toast('Added. Now upload a photo of it.')
      }
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (item: AdminGiftPackage) => {
    if (!(await confirm({ title: `Delete ${item.name}?`, message: 'Past orders keep their gift details. Customers can no longer choose it.', confirmLabel: 'Delete', danger: true }))) return
    try {
      await api(`/gift-packages/${item.id}`, { method: 'DELETE' })
      toast('Deleted.')
      reload()
    } catch (caught) {
      toast(errorText(caught), 'error')
    }
  }

  const openDraft = (item?: AdminGiftPackage) =>
    setDraft(item ? { id: item.id, name: item.name, description: item.description ?? '', price: String(Number(item.price)), position: String(item.position), isActive: item.isActive } : { name: '', description: '', price: '', position: String(data?.length ?? 0), isActive: true })

  return (
    <>
      <PageHeader title="Gift wrapping" description="Options customers can add at checkout. The price is added to the order; the customer can write a name for the label and a card message." actions={<Button variant="primary" icon="plus" onClick={() => openDraft()}>New option</Button>} />
      {error && <ErrorNote message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && data.length === 0 && (
        <Card>
          <EmptyState title="No gift wrapping yet" description="Add your gift bag and signature gift with candies." action={<Button variant="primary" onClick={() => openDraft()}>New option</Button>} />
        </Card>
      )}
      {data && data.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((item) => (
            <Card key={item.id} padded={false}>
              <div className="aspect-[4/3] overflow-hidden rounded-t-xl bg-stone-100 sm:rounded-t-lg">{item.image ? <img src={item.image.url} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-[13px] text-stone-400">No photo</div>}</div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{item.name}</p>
                  <span className="text-sm">{Number(item.price) ? `+ ${tmt(item.price)}` : 'Free'}</span>
                </div>
                {item.description && <p className="mt-1 line-clamp-2 text-[13px] text-stone-500">{item.description}</p>}
                <div className="mt-3 flex items-center justify-between">
                  {item.isActive ? <Badge tone="green">Offered</Badge> : <Badge>Hidden</Badge>}
                  <span className="flex gap-1">
                    <Button size="sm" onClick={() => openDraft(item)}>Edit</Button>
                    <Button size="sm" variant="ghost" onClick={() => void remove(item)}>Delete</Button>
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={!!draft}
        title={draft?.id ? 'Edit gift wrapping' : 'New gift wrapping'}
        onClose={() => setDraft(null)}
        footer={
          <>
            <Button onClick={() => setDraft(null)}>{draft?.id ? 'Close' : 'Cancel'}</Button>
            <Button variant="primary" loading={saving} onClick={() => void save()}>
              Save
            </Button>
          </>
        }
      >
        {draft && (
          <div className="flex flex-col gap-4">
            <Field label="Name" htmlFor="g-name">
              <Input id="g-name" autoFocus value={draft.name} placeholder="Signature gift" onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            </Field>
            <Field label="What is included" htmlFor="g-desc" hint="E.g. kraft bag, satin ribbon, name label, card with QR code, chocolates.">
              <Textarea id="g-desc" maxLength={500} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Price (TMT)" htmlFor="g-price">
                <Input id="g-price" type="number" min="0" step="1" inputMode="decimal" value={draft.price} onChange={(event) => setDraft({ ...draft, price: event.target.value })} />
              </Field>
              <Field label="Order in the list" htmlFor="g-pos" hint="Lower numbers first.">
                <Input id="g-pos" type="number" min="0" step="1" value={draft.position} onChange={(event) => setDraft({ ...draft, position: event.target.value })} />
              </Field>
            </div>
            <Toggle checked={draft.isActive} onChange={(isActive) => setDraft({ ...draft, isActive })} label="Offered at checkout" />
            {draft.id ? (
              <ImagePicker
                label="Photo"
                aspect="aspect-[4/3]"
                url={current?.image?.url}
                onUpload={async (file) => {
                  const form = new FormData()
                  form.append('image', file)
                  replace(await apiUpload<AdminGiftPackage>(`/gift-packages/${draft.id}/image`, form))
                  toast('Photo saved.')
                }}
                onRemove={async () => replace(await api<AdminGiftPackage>(`/gift-packages/${draft.id}/image`, { method: 'DELETE' }))}
              />
            ) : (
              <p className="text-[13px] text-stone-500">You can add a photo after saving.</p>
            )}
          </div>
        )}
      </Modal>
    </>
  )
}
