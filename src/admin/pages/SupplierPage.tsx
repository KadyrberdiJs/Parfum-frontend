import { useEffect, useState } from 'react'
import { Icon } from '../../components/Icon'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { dateTime, LEDGER_SOURCE, shortDate, signedTmt, tmt } from '../format'
import { useT } from '../i18n'
import { isPositiveAmount, MoneyInput, RegisterSelect, Stat, useRegisters } from '../money'
import type { Payment, Statement, Supplier, UnpaidInvoice } from '../types'
import { Button, Card, cx, EmptyState, errorText, ErrorNote, Field, Input, Loading, Modal, PageHeader, useApi, useUi } from '../ui'
import { balanceTone, SupplierForm, supplierDraft } from './SuppliersPage'

export function SupplierPage({ supplierId }: { supplierId: number }) {
  const a = useT()
  const supplier = useApi<Supplier>(`/suppliers/${supplierId}`)
  const unpaid = useApi<UnpaidInvoice[]>(`/suppliers/${supplierId}/unpaid-invoices`)
  const [tab, setTab] = useState<'unpaid' | 'statement'>('unpaid')
  const [editing, setEditing] = useState(false)
  const [paying, setPaying] = useState(false)
  const [version, setVersion] = useState(0)

  const refresh = () => {
    supplier.reload()
    unpaid.reload()
    setVersion((value) => value + 1)
  }

  if (supplier.error) return <ErrorNote message={supplier.error} onRetry={supplier.reload} />
  if (!supplier.data) return <Loading />
  const balance = Number(supplier.data.balance)

  return (
    <>
      <PageHeader
        back={
          <Link to="/admin/suppliers" className="mb-2 hidden items-center gap-1 text-[13px] text-stone-500 hover:text-stone-900 lg:inline-flex">
            <Icon name="left" size={14} />
            {a('Suppliers')}
          </Link>
        }
        title={supplier.data.name}
        description={[supplier.data.phone, supplier.data.address].filter(Boolean).join(' · ') || undefined}
        actions={
          <>
            <Button onClick={() => setEditing(true)} icon="edit">
              {a('Edit')}
            </Button>
            <Link to={`/admin/invoices/new?supplierId=${supplierId}`} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-4 text-sm font-medium text-stone-800 hover:bg-stone-50 sm:h-10 sm:rounded-md">
              <Icon name="plus" size={16} />
              {a('New invoice')}
            </Link>
            <Button variant="primary" onClick={() => setPaying(true)} disabled={balance >= 0}>
              {a('Pay supplier')}
            </Button>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3">
        <Stat label={balance < 0 ? a('We owe') : balance > 0 ? a('They owe us') : a('Balance')} value={tmt(Math.abs(balance))} tone={balance < 0 ? 'red' : balance > 0 ? 'green' : undefined} />
        <Stat label={a('Unpaid invoices')} value={String(unpaid.data?.length ?? '…')} />
      </div>

      <div className="no-scrollbar mb-4 flex gap-1 overflow-x-auto rounded-xl bg-stone-200/70 p-1 sm:w-fit sm:rounded-lg" role="tablist">
        {(['unpaid', 'statement'] as const).map((value) => (
          <button
            key={value}
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={cx('h-9 flex-1 shrink-0 rounded-lg px-3 text-[13px] whitespace-nowrap sm:h-8 sm:flex-none sm:rounded-md', tab === value ? 'bg-white font-medium text-stone-900 shadow-sm' : 'text-stone-600')}
          >
            {value === 'unpaid' ? a('Unpaid invoices') : a('Statement')}
          </button>
        ))}
      </div>

      {tab === 'unpaid' ? <UnpaidInvoices unpaid={unpaid} /> : <StatementCard supplierId={supplierId} version={version} />}

      <SupplierForm draft={editing ? supplierDraft(supplier.data) : null} onClose={() => setEditing(false)} onSaved={(saved) => supplier.setData(saved)} />
      <SettleModal open={paying} supplier={supplier.data} unpaid={unpaid.data ?? []} onClose={() => setPaying(false)} onDone={refresh} />
    </>
  )
}

function UnpaidInvoices({ unpaid }: { unpaid: ReturnType<typeof useApi<UnpaidInvoice[]>> }) {
  const a = useT()
  if (unpaid.error) return <ErrorNote message={unpaid.error} onRetry={unpaid.reload} />
  if (!unpaid.data) return <Loading />
  return (
    <Card padded={false}>
      {unpaid.data.length === 0 ? (
        <EmptyState title={a('Nothing to pay')} description={a('Every posted invoice of this supplier is paid.')} />
      ) : (
        <ul className="divide-y divide-stone-100">
          {unpaid.data.map((invoice) => (
            <li key={invoice.id}>
              <Link to={`/admin/invoices/${invoice.id}`} className="flex items-center justify-between gap-3 px-4 py-3.5 active:bg-stone-50 sm:px-5 sm:hover:bg-stone-50">
                <div className="min-w-0">
                  <p className="font-medium text-stone-900">{invoice.code}</p>
                  <p className="truncate text-xs text-stone-500">
                    {invoice.postedAt ? shortDate(invoice.postedAt) : ''} · {a('Total {amount}', { amount: tmt(invoice.total) })}
                    {Number(invoice.paid) > 0 && ` · ${a('paid {amount}', { amount: tmt(invoice.paid) })}`}
                  </p>
                </div>
                <span className="flex-none text-sm font-semibold text-red-700">{tmt(invoice.owed)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function StatementCard({ supplierId, version }: { supplierId: number; version: number }) {
  const a = useT()
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const query = new URLSearchParams({ limit: '100', ...(dateFrom ? { dateFrom } : {}), ...(dateTo ? { dateTo: nextDay(dateTo) } : {}) })
  const statement = useApi<Statement>(`/suppliers/${supplierId}/statement?${query}`)

  useEffect(() => {
    if (version > 0) statement.reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version])

  return (
    <Card padded={false}>
      <div className="grid grid-cols-2 gap-3 border-b border-stone-100 p-4 sm:flex sm:items-end sm:px-5">
        <Field label={a('From')} htmlFor="statement-from">
          <Input id="statement-from" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
        </Field>
        <Field label={a('To')} htmlFor="statement-to">
          <Input id="statement-to" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
        </Field>
      </div>
      {statement.error && (
        <div className="p-4">
          <ErrorNote message={statement.error} onRetry={statement.reload} />
        </div>
      )}
      {!statement.data && !statement.error && <Loading />}
      {statement.data && (
        <>
          <div className="flex items-center justify-between px-4 py-2.5 text-xs text-stone-500 sm:px-5">
            <span>{a('Opening balance')}</span>
            <span className={balanceTone(statement.data.openingBalance)}>{tmt(statement.data.openingBalance)}</span>
          </div>
          {statement.data.rows.length === 0 ? (
            <EmptyState title={a('No movements in this period')} />
          ) : (
            <ul className="divide-y divide-stone-100 border-y border-stone-100">
              {statement.data.rows.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-stone-900">
                      {a(LEDGER_SOURCE[row.source])}
                      {row.documentCode && <span className="ml-1.5 font-normal text-stone-500">{row.documentCode}</span>}
                    </p>
                    <p className="text-xs text-stone-500">{dateTime(row.createdAt)}</p>
                  </div>
                  <div className="flex-none text-right">
                    <p className={cx('text-sm font-semibold', Number(row.amount) < 0 ? 'text-red-700' : 'text-emerald-700')}>{signedTmt(row.amount)}</p>
                    <p className="text-xs text-stone-500">{tmt(row.balanceAfter)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center justify-between px-4 py-3 text-sm font-medium sm:px-5">
            <span>{a('Closing balance')}</span>
            <span className={balanceTone(statement.data.closingBalance)}>{tmt(statement.data.closingBalance)}</span>
          </div>
        </>
      )}
    </Card>
  )
}

function nextDay(date: string) {
  const day = new Date(`${date}T00:00:00`)
  day.setDate(day.getDate() + 1)
  return day.toISOString()
}

function SettleModal({ open, supplier, unpaid, onClose, onDone }: { open: boolean; supplier: Supplier; unpaid: UnpaidInvoice[]; onClose: () => void; onDone: () => void }) {
  const a = useT()
  const { toast } = useUi()
  const registers = useRegisters(supplier.shopId)
  const [registerId, setRegisterId] = useState('')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const owed = unpaid.reduce((sum, invoice) => sum + Number(invoice.owed), 0)

  useEffect(() => {
    if (!open) return
    setAmount(owed > 0 ? owed.toFixed(2) : '')
    setNote('')
    registers.reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    if (!registerId && registers.list.length === 1) setRegisterId(String(registers.list[0].id))
  }, [registers.list, registerId])

  const submit = async () => {
    if (!registerId) return toast(a('Choose a cash register.'), 'error')
    if (!isPositiveAmount(amount)) return toast(a('Enter an amount above zero.'), 'error')
    setBusy(true)
    try {
      const payments = await api<Payment[]>('/payments/settle-supplier', { method: 'POST', body: { supplierId: supplier.id, cashRegisterId: Number(registerId), amount: Number(amount), note: note.trim() || undefined } })
      toast(a('Paid {n} {n|invoice|invoices}.', { n: payments.length }))
      onDone()
      onClose()
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title={a('Pay {name}', { name: supplier.name })}
      description={a('The money pays the oldest invoices first.')}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{a('Cancel')}</Button>
          <Button variant="primary" loading={busy} onClick={() => void submit()}>
            {a('Save payment')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <RegisterSelect registers={registers.list} value={registerId} onChange={setRegisterId} id="settle-register" />
        <Field label={a('Amount (TMT)')} htmlFor="settle-amount" hint={a('Still owed: {amount}', { amount: tmt(owed) })}>
          <MoneyInput id="settle-amount" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <Field label={a('Note (optional)')} htmlFor="settle-note">
          <Input id="settle-note" maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
