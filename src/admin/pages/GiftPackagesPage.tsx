import { useState } from 'react'
import { api, apiUpload } from '../../lib/api'
import { cardSrc } from '../../lib/images'
import { tmt } from '../format'
import type { AdminGiftPackage } from '../types'
import { Badge, Button, Card, EMPTY_TRIO, EmptyState, errorText, ErrorNote, Field, ImagePicker, Input, Loading, Modal, PageHeader, Toggle, TranslatedField, trio, trioBody, useApi, useUi, type Trio } from '../ui'
import { useT } from '../i18n'

type Draft = { id?: number; name: Trio; description: Trio; price: string; position: string; isActive: boolean }

export function GiftPackagesPage() {
  const a = useT()
  const { data, setData, error, loading, reload } = useApi<AdminGiftPackage[]>('/gift-packages/manage')
  const { toast, confirm } = useUi()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  const current = draft?.id ? data?.find((item) => item.id === draft.id) : undefined
  const replace = (updated: AdminGiftPackage) => setData((list) => list?.map((item) => (item.id === updated.id ? updated : item)) ?? null)

  const save = async () => {
    if (!draft) return
    const price = Number(draft.price)
    if (draft.name.en.trim().length < 2) return toast(a('Enter a name (English).'), 'error')
    if (!(price >= 0) || draft.price === '') return toast(a('Enter the price (0 for free).'), 'error')
    setSaving(true)
    try {
      const body = { ...trioBody('name', draft.name), ...trioBody('description', draft.description), price, position: Number(draft.position) || 0, isActive: draft.isActive }
      const saved = await api<AdminGiftPackage>(draft.id ? `/gift-packages/${draft.id}` : '/gift-packages', { method: draft.id ? 'PATCH' : 'POST', body })
      if (draft.id) {
        replace(saved)
        setDraft(null)
        toast(a('Gift wrapping saved.'))
      } else {
        setData((list) => [...(list ?? []), saved])
        setDraft({ ...draft, id: saved.id })
        toast(a('Added. Now upload a photo of it.'))
      }
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (item: AdminGiftPackage) => {
    if (!(await confirm({ title: a('Delete {name}?', { name: item.name }), message: a('Past orders keep their gift details. Customers can no longer choose it.'), confirmLabel: a('Delete'), danger: true }))) return
    try {
      await api(`/gift-packages/${item.id}`, { method: 'DELETE' })
      toast(a('Deleted.'))
      reload()
    } catch (caught) {
      toast(errorText(caught), 'error')
    }
  }

  const openDraft = (item?: AdminGiftPackage) =>
    setDraft(item ? { id: item.id, name: trio(item, 'name'), description: trio(item, 'description'), price: String(Number(item.price)), position: String(item.position), isActive: item.isActive } : { name: EMPTY_TRIO, description: EMPTY_TRIO, price: '', position: String(data?.length ?? 0), isActive: true })

  return (
    <>
      <PageHeader title={a('Gift wrapping')} description={a('Options customers can add at checkout. The price is added to the order; the customer can write a name for the label and a card message.')} actions={<Button variant="primary" icon="plus" onClick={() => openDraft()}>{a('New option')}</Button>} />
      {error && <ErrorNote message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && data.length === 0 && (
        <Card>
          <EmptyState title={a('No gift wrapping yet')} description={a('Add your gift bag and signature gift with candies.')} action={<Button variant="primary" onClick={() => openDraft()}>{a('New option')}</Button>} />
        </Card>
      )}
      {data && data.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((item) => (
            <Card key={item.id} padded={false}>
              <div className="aspect-[4/3] overflow-hidden rounded-t-xl bg-stone-100 sm:rounded-t-lg">{item.image ? <img src={cardSrc(item.image)} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-[13px] text-stone-400">{a('No photo')}</div>}</div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{item.name}</p>
                  <span className="text-sm">{Number(item.price) ? `+ ${tmt(item.price)}` : a('Free')}</span>
                </div>
                {item.description && <p className="mt-1 line-clamp-2 text-[13px] text-stone-500">{item.description}</p>}
                <div className="mt-3 flex items-center justify-between">
                  {item.isActive ? <Badge tone="green">{a('Offered')}</Badge> : <Badge>{a('Hidden')}</Badge>}
                  <span className="flex gap-1">
                    <Button size="sm" onClick={() => openDraft(item)}>{a('Edit')}</Button>
                    <Button size="sm" variant="ghost" onClick={() => void remove(item)}>{a('Delete')}</Button>
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={!!draft}
        title={draft?.id ? a('Edit gift wrapping') : a('New gift wrapping')}
        onClose={() => setDraft(null)}
        footer={
          <>
            <Button onClick={() => setDraft(null)}>{draft?.id ? a('Close') : a('Cancel')}</Button>
            <Button variant="primary" loading={saving} onClick={() => void save()}>
              {a('Save')}
            </Button>
          </>
        }
      >
        {draft && (
          <div className="flex flex-col gap-4">
            <TranslatedField label={a('Name')} id="g-name" maxLength={100} placeholder={a('Signature gift')} value={draft.name} onChange={(name) => setDraft({ ...draft, name })} />
            <TranslatedField label={a('What is included')} id="g-desc" multiline maxLength={500} hint={a('E.g. kraft bag, satin ribbon, name label, card with QR code, chocolates.')} value={draft.description} onChange={(description) => setDraft({ ...draft, description })} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={a('Price (TMT)')} htmlFor="g-price">
                <Input id="g-price" type="number" min="0" step="1" inputMode="decimal" value={draft.price} onChange={(event) => setDraft({ ...draft, price: event.target.value })} />
              </Field>
              <Field label={a('Order in the list')} htmlFor="g-pos" hint={a('Lower numbers first.')}>
                <Input id="g-pos" type="number" min="0" step="1" value={draft.position} onChange={(event) => setDraft({ ...draft, position: event.target.value })} />
              </Field>
            </div>
            <Toggle checked={draft.isActive} onChange={(isActive) => setDraft({ ...draft, isActive })} label={a('Offered at checkout')} />
            {draft.id ? (
              <ImagePicker
                label={a('Photo')}
                aspect="aspect-[4/3]"
                url={current?.image?.url}
                onUpload={async (file) => {
                  const form = new FormData()
                  form.append('image', file)
                  replace(await apiUpload<AdminGiftPackage>(`/gift-packages/${draft.id}/image`, form))
                  toast(a('Photo saved.'))
                }}
                onRemove={async () => replace(await api<AdminGiftPackage>(`/gift-packages/${draft.id}/image`, { method: 'DELETE' }))}
              />
            ) : (
              <p className="text-[13px] text-stone-500">{a('You can add a photo after saving.')}</p>
            )}
          </div>
        )}
      </Modal>
    </>
  )
}
