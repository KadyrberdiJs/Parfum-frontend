import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { tmt } from '../format'
import { useT } from '../i18n'
import { ShopSelect, useShopChoice } from '../money'
import type { Supplier } from '../types'
import { Badge, Button, Card, EmptyState, errorText, ErrorNote, Field, Input, Loading, Modal, PageHeader, Textarea, Toggle, useApi, useUi } from '../ui'

type Draft = { id?: number; name: string; phone: string; address: string; note: string; isActive: boolean }
const EMPTY: Draft = { name: '', phone: '', address: '', note: '', isActive: true }

export function balanceTone(balance: string) {
  const amount = Number(balance)
  if (amount < 0) return 'text-red-700'
  if (amount > 0) return 'text-emerald-700'
  return 'text-stone-500'
}

export function SuppliersPage() {
  const a = useT()
  const [search, setSearch] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  const query = new URLSearchParams({ limit: '100', ...(search.trim() ? { search: search.trim() } : {}), ...(showInactive ? { includeInactive: 'true' } : {}) })
  const suppliers = useApi<Supplier[]>(`/suppliers?${query}`)
  const [draft, setDraft] = useState<Draft | null>(null)

  return (
    <>
      <PageHeader
        title={a('Suppliers')}
        description={a('Who you buy perfume from. A red balance is what you still owe them.')}
        actions={
          <Button variant="primary" icon="plus" onClick={() => setDraft(EMPTY)}>
            {a('Add supplier')}
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Input type="search" placeholder={a('Search name or phone')} value={search} onChange={(event) => setSearch(event.target.value)} className="w-full sm:w-72" aria-label={a('Search suppliers')} />
        <Toggle checked={showInactive} onChange={setShowInactive} label={a('Show hidden suppliers')} />
      </div>
      {suppliers.error && <ErrorNote message={suppliers.error} onRetry={suppliers.reload} />}
      {suppliers.loading && !suppliers.data && <Loading />}
      {suppliers.data && (
        <Card padded={false}>
          {suppliers.data.length === 0 ? (
            <EmptyState title={a('No suppliers yet')} description={a('Add the people or companies you buy from, then record their invoices.')} />
          ) : (
            <ul className="divide-y divide-stone-100">
              {suppliers.data.map((supplier) => (
                <li key={supplier.id}>
                  <Link to={`/admin/suppliers/${supplier.id}`} className="flex items-center justify-between gap-3 px-4 py-3.5 active:bg-stone-50 sm:px-5 sm:hover:bg-stone-50">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate font-medium text-stone-900">
                        {supplier.name}
                        {!supplier.isActive && <Badge>{a('Hidden')}</Badge>}
                      </p>
                      <p className="truncate text-xs text-stone-500">{supplier.phone ?? a('No phone')}</p>
                    </div>
                    <div className="flex flex-none items-center gap-2">
                      <span className={`text-sm font-semibold ${balanceTone(supplier.balance)}`}>{tmt(supplier.balance)}</span>
                      <Icon name="right" size={16} className="text-stone-400" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      <SupplierForm draft={draft} onClose={() => setDraft(null)} onSaved={suppliers.reload} />
    </>
  )
}

export function SupplierForm({ draft, onClose, onSaved }: { draft: Draft | null; onClose: () => void; onSaved: (supplier: Supplier) => void }) {
  const a = useT()
  const { toast } = useUi()
  const shopChoice = useShopChoice()
  const [form, setForm] = useState<Draft>(EMPTY)
  const [busy, setBusy] = useState(false)
  const [opened, setOpened] = useState<Draft | null>(null)

  if (draft !== opened) {
    setOpened(draft)
    if (draft) setForm(draft)
  }

  const save = async () => {
    if (form.name.trim().length < 2) return toast(a('Enter the supplier name.'), 'error')
    setBusy(true)
    try {
      const body = { name: form.name.trim(), phone: form.phone.trim() || undefined, address: form.address.trim() || undefined, note: form.note.trim() || undefined }
      const saved = form.id
        ? await api<Supplier>(`/suppliers/${form.id}`, { method: 'PATCH', body: { ...body, isActive: form.isActive } })
        : await api<Supplier>('/suppliers', { method: 'POST', body: { ...body, shopId: Number(shopChoice.shopId) || undefined } })
      toast(a('Supplier saved.'))
      onSaved(saved)
      onClose()
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={!!draft}
      title={form.id ? a('Edit supplier') : a('Add supplier')}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{a('Cancel')}</Button>
          <Button variant="primary" loading={busy} onClick={() => void save()}>
            {a('Save')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {!form.id && <ShopSelect choice={shopChoice} id="supplier-shop" />}
        <Field label={a('Name')} htmlFor="supplier-name">
          <Input id="supplier-name" maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        </Field>
        <Field label={a('Phone')} htmlFor="supplier-phone">
          <Input id="supplier-phone" type="tel" inputMode="tel" maxLength={30} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
        </Field>
        <Field label={a('Address')} htmlFor="supplier-address">
          <Input id="supplier-address" maxLength={200} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
        </Field>
        <Field label={a('Note')} htmlFor="supplier-note">
          <Textarea id="supplier-note" rows={2} maxLength={500} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} />
        </Field>
        {form.id && <Toggle checked={form.isActive} onChange={(value) => setForm({ ...form, isActive: value })} label={a('Active')} description={a('Hidden suppliers keep their history but are left out of new invoices.')} />}
      </div>
    </Modal>
  )
}

export function supplierDraft(supplier: Supplier): Draft {
  return { id: supplier.id, name: supplier.name, phone: supplier.phone ?? '', address: supplier.address ?? '', note: supplier.note ?? '', isActive: supplier.isActive }
}
