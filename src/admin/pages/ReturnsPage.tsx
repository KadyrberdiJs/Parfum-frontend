import { useState } from 'react'
import { api } from '../../lib/api'
import { Link, useSearchParams } from '../../lib/router'
import { dateTime, ml, RETURN_REASON, tmt } from '../format'
import { useT, type AdminKey } from '../i18n'
import { PaymentModal, PaymentsList, ReturnStatusBadge } from '../money'
import type { ProductReturn } from '../types'
import { Badge, Button, Card, cx, EmptyState, errorText, ErrorNote, Loading, Modal, PageHeader, useApi, useUi } from '../ui'

type Kind = '' | 'CUSTOMER' | 'SUPPLIER'
const FILTERS: Array<{ value: Kind; label: AdminKey }> = [
  { value: '', label: 'All' },
  { value: 'CUSTOMER', label: 'From customers' },
  { value: 'SUPPLIER', label: 'To suppliers' },
]

export function ReturnsPage() {
  const a = useT()
  const [params, setParams] = useSearchParams()
  const kind = (params.get('kind') ?? '') as Kind
  const returns = useApi<ProductReturn[]>(`/returns?limit=100${kind ? `&kind=${kind}` : ''}`)
  const [open, setOpen] = useState<ProductReturn | null>(null)

  return (
    <>
      <PageHeader title={a('Returns')} description={a('Start a customer return from a completed order, and a supplier return from a posted invoice.')} />
      <div className="no-scrollbar mb-4 flex gap-1 overflow-x-auto rounded-xl bg-stone-200/70 p-1 sm:w-fit sm:rounded-lg" role="tablist">
        {FILTERS.map((filter) => (
          <button
            key={filter.value}
            role="tab"
            aria-selected={kind === filter.value}
            onClick={() => setParams({ kind: filter.value || null })}
            className={cx('h-9 shrink-0 rounded-lg px-3 text-[13px] whitespace-nowrap sm:h-8 sm:rounded-md', kind === filter.value ? 'bg-white font-medium text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900')}
          >
            {a(filter.label)}
          </button>
        ))}
      </div>
      {returns.error && <ErrorNote message={returns.error} onRetry={returns.reload} />}
      {returns.loading && !returns.data && <Loading />}
      {returns.data && (
        <Card padded={false}>
          {returns.data.length === 0 ? (
            <EmptyState title={a('No returns yet')} />
          ) : (
            <ul className="divide-y divide-stone-100">
              {returns.data.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => setOpen(item)} className="flex w-full flex-col gap-1.5 px-4 py-3.5 text-left active:bg-stone-50 sm:px-5 sm:hover:bg-stone-50">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="flex min-w-0 items-baseline gap-2">
                        <span className="shrink-0 text-xs font-medium text-stone-500">{item.code}</span>
                        <span className="truncate font-medium text-stone-900">{item.kind === 'CUSTOMER' ? a('Order #{id}', { id: item.orderId ?? '' }) : a('Invoice #{id}', { id: item.invoiceId ?? '' })}</span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold">{tmt(item.total)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
                      <span>
                        {dateTime(item.createdAt)} · {a(RETURN_REASON[item.reason])}
                      </span>
                      <ReturnStatusBadge status={item.status} />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      <ReturnDetail
        productReturn={open}
        onClose={() => setOpen(null)}
        onChanged={(updated) => {
          setOpen(updated)
          returns.reload()
        }}
      />
    </>
  )
}

export function ReturnDetail({ productReturn, onClose, onChanged }: { productReturn: ProductReturn | null; onClose: () => void; onChanged: (updated: ProductReturn) => void }) {
  const a = useT()
  const { toast, confirm } = useUi()
  const [busy, setBusy] = useState(false)
  const [refunding, setRefunding] = useState(false)
  const [version, setVersion] = useState(0)
  const dues = useApi<{ payable: string }>(productReturn?.status === 'POSTED' ? `/payments/dues?returnId=${productReturn.id}` : null)
  if (!productReturn) return null
  const isCustomer = productReturn.kind === 'CUSTOMER'

  const reload = async () => onChanged(await api<ProductReturn>(`/returns/${productReturn.id}`))

  const cancel = async () => {
    const ok = await confirm({
      title: a('Cancel return {code}?', { code: productReturn.code }),
      message: isCustomer ? a('The perfume leaves the shelf again and the order is worth what it was. Void its refunds first.') : a('The millilitres come back on the shelf and the supplier debt returns. Void its refunds first.'),
      confirmLabel: a('Cancel return'),
      danger: true,
    })
    if (!ok) return
    setBusy(true)
    try {
      onChanged(await api<ProductReturn>(`/returns/${productReturn.id}/cancel`, { method: 'POST' }))
      toast(a('Return {code} cancelled.', { code: productReturn.code }))
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Modal
        open
        title={a('Return {code}', { code: productReturn.code })}
        description={`${dateTime(productReturn.createdAt)} · ${a(RETURN_REASON[productReturn.reason])}`}
        onClose={onClose}
        footer={
          productReturn.status === 'POSTED' ? (
            <>
              <Button variant="danger" loading={busy} onClick={() => void cancel()}>
                {a('Cancel return')}
              </Button>
              <Button variant="primary" onClick={() => setRefunding(true)} disabled={!dues.data || Number(dues.data.payable) <= 0}>
                {isCustomer ? a('Give money back') : a('Money back from supplier')}
              </Button>
            </>
          ) : undefined
        }
      >
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <ReturnStatusBadge status={productReturn.status} />
          <Badge tone="neutral">{isCustomer ? a('From a customer') : a('To a supplier')}</Badge>
          {isCustomer ? (
            <span className="text-[13px] text-stone-600">{a('Order #{id}', { id: productReturn.orderId ?? '' })}</span>
          ) : (
            <Link to={`/admin/invoices/${productReturn.invoiceId}`} className="text-[13px] text-brand-700 underline">
              {a('Invoice #{id}', { id: productReturn.invoiceId ?? '' })}
            </Link>
          )}
        </div>
        <ul className="mb-4 divide-y divide-stone-100 overflow-hidden rounded-lg border border-stone-200/80">
          {productReturn.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{item.product.name}</p>
                <p className="text-xs text-stone-500">
                  {isCustomer ? a('{n} {n|bottle|bottles}', { n: item.quantity }) : ml(item.quantity)} · {ml(item.quantityMl)}
                  {!item.restock && ` · ${a('damaged')}`}
                </p>
              </div>
              <span className="flex-none text-sm font-semibold">{tmt(item.amount)}</span>
            </li>
          ))}
          <li className="flex items-center justify-between px-3 py-2.5 text-sm font-semibold">
            <span>{a('Total')}</span>
            <span>{tmt(productReturn.total)}</span>
          </li>
        </ul>
        <p className="mb-2 text-[13px] font-medium text-stone-700">{a('Money given back')}</p>
        <PaymentsList
          query={`returnId=${productReturn.id}`}
          version={version}
          onChanged={() => {
            dues.reload()
            void reload()
          }}
        />
        {productReturn.note && <p className="mt-4 text-sm text-stone-600">{productReturn.note}</p>}
      </Modal>
      <PaymentModal
        open={refunding}
        title={isCustomer ? a('Give money back') : a('Money back from supplier')}
        target={{ returnId: productReturn.id }}
        shopId={productReturn.shopId}
        suggested={dues.data?.payable}
        onClose={() => setRefunding(false)}
        onDone={() => {
          dues.reload()
          setVersion((value) => value + 1)
          void reload()
        }}
      />
    </>
  )
}
