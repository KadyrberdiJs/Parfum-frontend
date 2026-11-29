import { Icon } from '../../components/Icon'
import { Link, useSearchParams } from '../../lib/router'
import { INVOICE_STATUS, shortDate, tmt } from '../format'
import { useT, type AdminKey } from '../i18n'
import type { Invoice, InvoiceStatus } from '../types'
import { Badge, Card, cx, EmptyState, ErrorNote, Loading, PageHeader, useApi } from '../ui'

const FILTERS: Array<{ value: InvoiceStatus | ''; label: AdminKey }> = [
  { value: '', label: 'All' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'POSTED', label: 'Posted' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

export function InvoicesPage() {
  const a = useT()
  const [params, setParams] = useSearchParams()
  const status = (params.get('status') ?? '') as InvoiceStatus | ''
  const invoices = useApi<Invoice[]>(`/invoices?limit=100${status ? `&status=${status}` : ''}`)

  return (
    <>
      <PageHeader
        title={a('Purchases')}
        description={a('Supplier invoices. Posting one puts the millilitres on the shelf and records what you owe.')}
        actions={
          <Link to="/admin/invoices/new" className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700 sm:h-10 sm:rounded-md">
            <Icon name="plus" size={16} />
            {a('New invoice')}
          </Link>
        }
      />
      <div className="no-scrollbar mb-4 flex gap-1 overflow-x-auto rounded-xl bg-stone-200/70 p-1 sm:w-fit sm:rounded-lg" role="tablist" aria-label={a('Filter by status')}>
        {FILTERS.map((filter) => (
          <button
            key={filter.value}
            role="tab"
            aria-selected={status === filter.value}
            onClick={() => setParams({ status: filter.value || null })}
            className={cx('h-9 shrink-0 rounded-lg px-3 text-[13px] whitespace-nowrap sm:h-8 sm:rounded-md', status === filter.value ? 'bg-white font-medium text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900')}
          >
            {a(filter.label)}
          </button>
        ))}
      </div>
      {invoices.error && <ErrorNote message={invoices.error} onRetry={invoices.reload} />}
      {invoices.loading && !invoices.data && <Loading />}
      {invoices.data && (
        <Card padded={false}>
          {invoices.data.length === 0 ? (
            <EmptyState title={a('No invoices here yet')} description={a('Record each delivery from a supplier as an invoice.')} />
          ) : (
            <ul className="divide-y divide-stone-100">
              {invoices.data.map((invoice) => {
                const millilitres = invoice.items.reduce((sum, item) => sum + item.quantityMl, 0)
                return (
                  <li key={invoice.id}>
                    <Link to={`/admin/invoices/${invoice.id}`} className="flex flex-col gap-1.5 px-4 py-3.5 active:bg-stone-50 sm:px-5 sm:hover:bg-stone-50">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="flex min-w-0 items-baseline gap-2">
                          <span className="shrink-0 text-xs font-medium text-stone-500">{invoice.code}</span>
                          <span className="truncate font-medium text-stone-900">{invoice.supplier.name}</span>
                        </span>
                        <span className="shrink-0 text-sm font-semibold text-stone-900">{tmt(invoice.total)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
                        <span>
                          {shortDate(invoice.postedAt ?? invoice.createdAt)} · {a('{n} {n|line|lines}', { n: invoice.items.length })} · {millilitres.toLocaleString('en-US')} ml
                        </span>
                        <Badge tone={INVOICE_STATUS[invoice.status].tone}>{a(INVOICE_STATUS[invoice.status].label)}</Badge>
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      )}
    </>
  )
}
