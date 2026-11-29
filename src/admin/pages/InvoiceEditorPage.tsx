import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { api } from '../../lib/api'
import { Link, useRouter, useSearchParams } from '../../lib/router'
import { dateTime, INVOICE_STATUS, ml, tmt } from '../format'
import { useT } from '../i18n'
import { MoneyInput, PaymentModal, PaymentsList, ReturnModal, ReturnStatusBadge, Stat } from '../money'
import type { Dues, Invoice, ProductReturn, StockCostRow, Supplier } from '../types'
import { Badge, Button, Card, EmptyState, errorText, ErrorNote, Field, IconButton, Input, Loading, Modal, PageHeader, Select, useApi, useUi } from '../ui'

type Line = { key: number; product: { id: number; name: string; brand: string | null }; quantityMl: string; pricePerMl: string }
type ExpenseLine = { key: number; name: string; amount: string }

const roundCents = (value: number) => Math.round(value * 100) / 100

export function InvoiceEditorPage({ invoiceId }: { invoiceId: number | null }) {
  const invoice = useApi<Invoice>(invoiceId ? `/invoices/${invoiceId}` : null)
  if (!invoiceId) return <InvoiceForm initial={null} />
  if (invoice.error) return <ErrorNote message={invoice.error} onRetry={invoice.reload} />
  if (!invoice.data) return <Loading />
  if (invoice.data.status === 'DRAFT') return <InvoiceForm key={invoice.data.id} initial={invoice.data} onPosted={invoice.reload} />
  return <PostedInvoice invoice={invoice.data} onChanged={invoice.reload} />
}

function BackLink() {
  const a = useT()
  return (
    <Link to="/admin/invoices" className="mb-2 hidden items-center gap-1 text-[13px] text-stone-500 hover:text-stone-900 lg:inline-flex">
      <Icon name="left" size={14} />
      {a('Purchases')}
    </Link>
  )
}

// ───────────── Draft: edit lines and expenses, then post

function InvoiceForm({ initial, onPosted }: { initial: Invoice | null; onPosted?: () => void }) {
  const a = useT()
  const { toast, confirm } = useUi()
  const { navigate } = useRouter()
  const [params] = useSearchParams()
  const suppliers = useApi<Supplier[]>('/suppliers?limit=100')
  const nextKey = useRef(1)
  const key = () => nextKey.current++
  const [supplierId, setSupplierId] = useState(String(initial?.supplier.id ?? params.get('supplierId') ?? ''))
  const [note, setNote] = useState(initial?.note ?? '')
  const [lines, setLines] = useState<Line[]>(() => (initial?.items ?? []).map((item) => ({ key: key(), product: item.product, quantityMl: String(item.quantityMl), pricePerMl: String(Number(item.pricePerMl)) })))
  const [expenses, setExpenses] = useState<ExpenseLine[]>(() => (initial?.expenses ?? []).map((expense) => ({ key: key(), name: expense.name, amount: String(Number(expense.amount)) })))
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState<'save' | 'post' | 'delete' | null>(null)

  const supplier = suppliers.data?.find((item) => item.id === Number(supplierId))
  const lineAmount = (line: Line) => roundCents(Number(line.quantityMl) * Number(line.pricePerMl) || 0)
  const goodsTotal = lines.reduce((sum, line) => sum + lineAmount(line), 0)
  const expensesTotal = expenses.reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0)

  const updateLine = (lineKey: number, change: Partial<Line>) => setLines((current) => current.map((line) => (line.key === lineKey ? { ...line, ...change } : line)))
  const updateExpense = (expenseKey: number, change: Partial<ExpenseLine>) => setExpenses((current) => current.map((expense) => (expense.key === expenseKey ? { ...expense, ...change } : expense)))

  const problem = () => {
    if (!supplierId) return a('Choose the supplier.')
    if (lines.length === 0) return a('Add at least one product.')
    const badLine = lines.find((line) => !(Number.isInteger(Number(line.quantityMl)) && Number(line.quantityMl) > 0) || line.pricePerMl === '' || Number(line.pricePerMl) < 0)
    if (badLine) return a('{name}: enter whole millilitres and a price per ml.', { name: badLine.product.name })
    const badExpense = expenses.find((expense) => !expense.name.trim() || !(Number(expense.amount) > 0))
    if (badExpense) return a('Every extra cost needs a name and an amount above zero.')
    return null
  }

  const body = () => ({
    supplierId: Number(supplierId),
    note: note.trim() || undefined,
    items: lines.map((line) => ({ productId: line.product.id, quantityMl: Number(line.quantityMl), pricePerMl: Number(line.pricePerMl) })),
    expenses: expenses.map((expense) => ({ name: expense.name.trim(), amount: Number(expense.amount) })),
  })

  const save = async () => {
    const saved = initial ? await api<Invoice>(`/invoices/${initial.id}`, { method: 'PATCH', body: body() }) : await api<Invoice>('/invoices', { method: 'POST', body: body() })
    return saved
  }

  const saveDraft = async (event?: FormEvent) => {
    event?.preventDefault()
    const message = problem()
    if (message) return toast(message, 'error')
    setBusy('save')
    try {
      const saved = await save()
      toast(a('Draft {code} saved.', { code: saved.code }))
      if (!initial) navigate(`/admin/invoices/${saved.id}`, { replace: true })
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(null)
    }
  }

  const post = async () => {
    const message = problem()
    if (message) return toast(message, 'error')
    const ok = await confirm({
      title: a('Post this invoice?'),
      message: a('{ml} go on the shelf and {amount} is added to what you owe {name}. A posted invoice can only be cancelled, not edited.', { ml: ml(lines.reduce((sum, line) => sum + Number(line.quantityMl), 0)), amount: tmt(goodsTotal + expensesTotal), name: supplier?.name ?? '' }),
      confirmLabel: a('Post invoice'),
    })
    if (!ok) return
    setBusy('post')
    try {
      const saved = await save()
      await api<Invoice>(`/invoices/${saved.id}/post`, { method: 'POST' })
      toast(a('Invoice {code} posted.', { code: saved.code }))
      if (onPosted) onPosted()
      else navigate(`/admin/invoices/${saved.id}`, { replace: true })
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    if (!initial) return
    const ok = await confirm({ title: a('Delete draft {code}?', { code: initial.code }), message: a('Nothing was posted yet, so nothing else changes.'), confirmLabel: a('Delete'), danger: true })
    if (!ok) return
    setBusy('delete')
    try {
      await api(`/invoices/${initial.id}`, { method: 'DELETE' })
      toast(a('Deleted.'))
      navigate('/admin/invoices', { replace: true })
    } catch (caught) {
      toast(errorText(caught), 'error')
      setBusy(null)
    }
  }

  return (
    <form onSubmit={(event) => void saveDraft(event)} noValidate className="pb-20 lg:pb-0">
      <PageHeader
        back={<BackLink />}
        title={initial ? a('Invoice {code}', { code: initial.code }) : a('New invoice')}
        description={a('Enter what arrived: total millilitres and the price per ml. Delivery and customs are spread over the lines by value.')}
        actions={
          <div className="hidden items-center gap-2 lg:flex">
            {initial && (
              <Button type="button" variant="danger" loading={busy === 'delete'} onClick={() => void remove()}>
                {a('Delete')}
              </Button>
            )}
            <Button type="submit" loading={busy === 'save'}>
              {a('Save draft')}
            </Button>
            <Button type="button" variant="primary" loading={busy === 'post'} onClick={() => void post()}>
              {a('Post invoice')}
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px] lg:items-start lg:gap-6">
        <div className="flex flex-col gap-4">
          <Card>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={a('Supplier')} htmlFor="invoice-supplier" hint={suppliers.data?.length === 0 ? a('Add a supplier first (Money › Suppliers).') : undefined}>
                <Select id="invoice-supplier" value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
                  <option value="">{a('Choose…')}</option>
                  {(suppliers.data ?? []).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={a('Note (optional)')} htmlFor="invoice-note">
                <Input id="invoice-note" maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
              </Field>
            </div>
          </Card>

          <Card
            title={a('Products')}
            padded={false}
            actions={
              <Button type="button" size="sm" icon="plus" onClick={() => setPicking(true)} disabled={!supplier}>
                {a('Add product')}
              </Button>
            }
          >
            {lines.length === 0 ? (
              <EmptyState title={a('No products yet')} description={supplier ? a('Add each perfume that arrived.') : a('Choose the supplier first.')} />
            ) : (
              <ul className="divide-y divide-stone-100">
                {lines.map((line) => (
                  <li key={line.key} className="px-4 py-3.5 sm:px-5">
                    <div className="mb-2.5 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-stone-900">{line.product.name}</p>
                        {line.product.brand && <p className="truncate text-xs text-stone-500">{line.product.brand}</p>}
                      </div>
                      <IconButton type="button" label={a('Remove')} icon="trash" onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))} className="-mr-2 -mt-1.5 flex-none" />
                    </div>
                    <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2.5">
                      <Field label={a('Millilitres')} htmlFor={`line-ml-${line.key}`}>
                        <Input id={`line-ml-${line.key}`} type="number" inputMode="numeric" min={1} step={1} value={line.quantityMl} onChange={(event) => updateLine(line.key, { quantityMl: event.target.value })} />
                      </Field>
                      <Field label={a('Price per ml')} htmlFor={`line-price-${line.key}`}>
                        <Input id={`line-price-${line.key}`} type="number" inputMode="decimal" min={0} step="0.0001" value={line.pricePerMl} onChange={(event) => updateLine(line.key, { pricePerMl: event.target.value })} />
                      </Field>
                      <div className="flex h-11 min-w-[84px] flex-col items-end justify-center sm:h-10">
                        <span className="text-[11px] text-stone-500">{a('Amount')}</span>
                        <span className="text-sm font-semibold text-stone-900">{tmt(lineAmount(line))}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title={a('Extra costs')}
            description={a('Delivery, customs and similar. They raise the cost of the goods, not what the shelf price is.')}
            padded={false}
            actions={
              <Button type="button" size="sm" icon="plus" onClick={() => setExpenses((current) => [...current, { key: key(), name: '', amount: '' }])}>
                {a('Add')}
              </Button>
            }
          >
            {expenses.length === 0 ? (
              <p className="px-4 py-4 text-sm text-stone-500 sm:px-5">{a('No extra costs.')}</p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {expenses.map((expense) => (
                  <li key={expense.key} className="grid grid-cols-[1fr_110px_auto] items-end gap-2.5 px-4 py-3 sm:px-5">
                    <Field label={a('Name')} htmlFor={`expense-name-${expense.key}`}>
                      <Input id={`expense-name-${expense.key}`} maxLength={100} placeholder={a('Delivery')} value={expense.name} onChange={(event) => updateExpense(expense.key, { name: event.target.value })} />
                    </Field>
                    <Field label="TMT" htmlFor={`expense-amount-${expense.key}`}>
                      <MoneyInput id={`expense-amount-${expense.key}`} value={expense.amount} onChange={(event) => updateExpense(expense.key, { amount: event.target.value })} />
                    </Field>
                    <IconButton type="button" label={a('Remove')} icon="trash" onClick={() => setExpenses((current) => current.filter((item) => item.key !== expense.key))} className="mb-0.5" />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card title={a('Total')} className="lg:sticky lg:top-6">
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-stone-500">{a('Goods')}</dt>
              <dd>{tmt(goodsTotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-stone-500">{a('Extra costs')}</dt>
              <dd>{tmt(expensesTotal)}</dd>
            </div>
            <div className="mt-1 flex justify-between border-t border-stone-100 pt-2 text-base font-semibold">
              <dt>{a('Invoice total')}</dt>
              <dd>{tmt(roundCents(goodsTotal + expensesTotal))}</dd>
            </div>
          </dl>
          {initial && (
            <Button type="button" variant="ghost" className="mt-3 w-full text-red-700 lg:hidden" loading={busy === 'delete'} onClick={() => void remove()}>
              {a('Delete draft')}
            </Button>
          )}
        </Card>
      </div>

      {/* Mobile sticky actions above the bottom navigation */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 grid grid-cols-2 gap-2 border-t border-stone-200 bg-white/95 px-4 py-2.5 backdrop-blur-md lg:hidden">
        <Button type="submit" loading={busy === 'save'}>
          {a('Save draft')}
        </Button>
        <Button type="button" variant="primary" loading={busy === 'post'} onClick={() => void post()}>
          {a('Post invoice')}
        </Button>
      </div>

      <ProductPicker
        open={picking}
        shopId={supplier?.shopId}
        onClose={() => setPicking(false)}
        onPick={(product) => {
          setLines((current) => [...current, { key: key(), product, quantityMl: '', pricePerMl: Number(product.averageCostPerMl) > 0 ? String(Number(product.averageCostPerMl)) : '' }])
          setPicking(false)
        }}
      />
    </form>
  )
}

function ProductPicker({ open, shopId, onClose, onPick }: { open: boolean; shopId?: number; onClose: () => void; onPick: (product: StockCostRow) => void }) {
  const a = useT()
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])
  useEffect(() => {
    if (open) setSearch('')
  }, [open])
  const query = new URLSearchParams({ limit: '30', ...(term ? { search: term } : {}), ...(shopId ? { shopId: String(shopId) } : {}) })
  const products = useApi<StockCostRow[]>(open ? `/stock-cost?${query}` : null)

  return (
    <Modal open={open} title={a('Add product')} onClose={onClose}>
      <Input type="search" autoFocus placeholder={a('Search perfume')} value={search} onChange={(event) => setSearch(event.target.value)} aria-label={a('Search perfume')} className="mb-3" />
      {products.loading && <Loading />}
      {products.data && products.data.length === 0 && <EmptyState title={a('No perfume matches your search')} />}
      {products.data && products.data.length > 0 && (
        <ul className="-mx-4 divide-y divide-stone-100 sm:-mx-5">
          {products.data.map((product) => (
            <li key={product.id}>
              <button type="button" onClick={() => onPick(product)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left active:bg-stone-50 sm:px-5 sm:hover:bg-stone-50">
                <div className="min-w-0">
                  <p className="truncate font-medium text-stone-900">{product.name}</p>
                  <p className="truncate text-xs text-stone-500">
                    {[product.brand, a('{ml} in stock', { ml: ml(product.stockMl) })].filter(Boolean).join(' · ')}
                  </p>
                </div>
                {Number(product.averageCostPerMl) > 0 && <span className="flex-none text-xs text-stone-500">{a('{price}/ml', { price: tmt(Number(product.averageCostPerMl).toFixed(2)) })}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}

// ───────────── Posted or cancelled: read only, with payments and returns

function PostedInvoice({ invoice, onChanged }: { invoice: Invoice; onChanged: () => void }) {
  const a = useT()
  const { toast, confirm } = useUi()
  const isPosted = invoice.status === 'POSTED'
  const dues = useApi<Dues & { payable: string }>(isPosted ? `/payments/dues?invoiceId=${invoice.id}` : null)
  const returns = useApi<ProductReturn[]>(`/returns?invoiceId=${invoice.id}&limit=100`)
  const [paying, setPaying] = useState(false)
  const [returning, setReturning] = useState(false)
  const [refundingReturn, setRefundingReturn] = useState<ProductReturn | null>(null)
  const [version, setVersion] = useState(0)
  const [cancelling, setCancelling] = useState(false)

  const refresh = () => {
    dues.reload()
    returns.reload()
    setVersion((value) => value + 1)
  }

  const cancel = async () => {
    const ok = await confirm({
      title: a('Cancel invoice {code}?', { code: invoice.code }),
      message: a('The millilitres leave the shelf again and the debt to the supplier is removed. Void its payments and cancel its returns first.'),
      confirmLabel: a('Cancel invoice'),
      danger: true,
    })
    if (!ok) return
    setCancelling(true)
    try {
      await api(`/invoices/${invoice.id}/cancel`, { method: 'POST' })
      toast(a('Invoice {code} cancelled.', { code: invoice.code }))
      onChanged()
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setCancelling(false)
    }
  }

  return (
    <>
      <PageHeader
        back={<BackLink />}
        title={a('Invoice {code}', { code: invoice.code })}
        description={`${invoice.supplier.name}${invoice.postedAt ? ` · ${dateTime(invoice.postedAt)}` : ''}`}
        actions={
          isPosted ? (
            <>
              <Button onClick={() => setReturning(true)}>{a('Return to supplier')}</Button>
              <Button variant="primary" onClick={() => setPaying(true)} disabled={!dues.data || Number(dues.data.payable) <= 0}>
                {a('Pay')}
              </Button>
            </>
          ) : (
            <Badge tone={INVOICE_STATUS[invoice.status].tone}>{a(INVOICE_STATUS[invoice.status].label)}</Badge>
          )
        }
      />

      {isPosted && dues.data && (
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label={a('Invoice total')} value={tmt(dues.data.total)} />
          <Stat label={a('Paid')} value={tmt(dues.data.paid)} />
          <Stat label={a('Returned')} value={tmt(dues.data.returned)} />
          <Stat label={Number(dues.data.owed) < 0 ? a('Supplier owes us') : a('Still owed')} value={tmt(Math.abs(Number(dues.data.owed)))} tone={Number(dues.data.owed) > 0 ? 'red' : 'green'} />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
        <Card title={a('Products')} padded={false}>
          <ul className="divide-y divide-stone-100">
            {invoice.items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <p className="truncate font-medium text-stone-900">{item.product.name}</p>
                  <p className="text-xs text-stone-500">
                    {ml(item.quantityMl)} × {tmt(Number(item.pricePerMl).toFixed(4))}
                    {Number(item.expenseShare) > 0 && ` · ${a('+{amount} extra costs', { amount: tmt(item.expenseShare) })}`}
                  </p>
                  <p className="text-xs text-stone-500">{a('Landed cost {price}/ml', { price: tmt(Number(item.landedPricePerMl).toFixed(4)) })}</p>
                </div>
                <span className="flex-none text-sm font-semibold">{tmt(item.amount)}</span>
              </li>
            ))}
            {invoice.expenses.map((expense) => (
              <li key={`expense-${expense.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm sm:px-5">
                <span className="text-stone-600">{expense.name}</span>
                <span>{tmt(expense.amount)}</span>
              </li>
            ))}
            <li className="flex items-center justify-between gap-3 px-4 py-3 font-semibold sm:px-5">
              <span>{a('Invoice total')}</span>
              <span>{tmt(invoice.total)}</span>
            </li>
          </ul>
          {invoice.note && <p className="border-t border-stone-100 px-4 py-3 text-sm text-stone-600 sm:px-5">{invoice.note}</p>}
        </Card>

        <div className="flex flex-col gap-4">
          <Card title={a('Payments')}>
            <PaymentsList query={`invoiceId=${invoice.id}&includeVoided=false`} version={version} onChanged={refresh} />
          </Card>
          <Card title={a('Returns')}>
            {returns.data && returns.data.length === 0 && <p className="text-sm text-stone-500">{a('Nothing was returned.')}</p>}
            {returns.data && returns.data.length > 0 && (
              <ul className="flex flex-col gap-2">
                {returns.data.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-stone-200/80 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        {item.code} · {tmt(item.total)}
                      </p>
                      <p className="text-xs text-stone-500">{dateTime(item.createdAt)}</p>
                    </div>
                    <div className="flex flex-none items-center gap-2">
                      <ReturnStatusBadge status={item.status} />
                      {item.status === 'POSTED' && (
                        <Button size="sm" variant="ghost" onClick={() => setRefundingReturn(item)}>
                          {a('Refund')}
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {isPosted && (
            <Button variant="danger" loading={cancelling} onClick={() => void cancel()} className="w-full sm:w-auto sm:self-start">
              {a('Cancel invoice')}
            </Button>
          )}
        </div>
      </div>

      <PaymentModal
        open={paying}
        title={a('Pay invoice {code}', { code: invoice.code })}
        description={invoice.supplier.name}
        target={{ invoiceId: invoice.id }}
        shopId={invoice.shopId}
        suggested={dues.data?.payable}
        onClose={() => setPaying(false)}
        onDone={refresh}
      />
      <ReturnModal open={returning} source={{ invoiceId: invoice.id }} shopId={invoice.shopId} onClose={() => setReturning(false)} onDone={refresh} />
      {refundingReturn && (
        <RefundFromSupplier productReturn={refundingReturn} shopId={invoice.shopId} onClose={() => setRefundingReturn(null)} onDone={refresh} />
      )}
    </>
  )
}

function RefundFromSupplier({ productReturn, shopId, onClose, onDone }: { productReturn: ProductReturn; shopId: number; onClose: () => void; onDone: () => void }) {
  const a = useT()
  const dues = useApi<{ payable: string }>(`/payments/dues?returnId=${productReturn.id}`)
  return (
    <PaymentModal
      open={!!dues.data}
      title={a('Money back for {code}', { code: productReturn.code })}
      description={a('The supplier pays back money for returned goods you already paid for.')}
      target={{ returnId: productReturn.id }}
      shopId={shopId}
      suggested={dues.data?.payable}
      onClose={onClose}
      onDone={onDone}
    />
  )
}
