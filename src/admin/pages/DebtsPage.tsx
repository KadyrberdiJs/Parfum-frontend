import { Icon } from '../../components/Icon'
import { Link, useSearchParams } from '../../lib/router'
import { tmt } from '../format'
import { useT, type AdminKey } from '../i18n'
import { Stat } from '../money'
import type { CustomerDebt, SupplierBalance } from '../types'
import { Card, cx, EmptyState, ErrorNote, Loading, PageHeader, useApi } from '../ui'

type Tab = 'we-owe' | 'owed-to-us' | 'customers'

const TABS: Array<{ value: Tab; label: AdminKey }> = [
  { value: 'we-owe', label: 'We owe suppliers' },
  { value: 'owed-to-us', label: 'Suppliers owe us' },
  { value: 'customers', label: 'Customers owe us' },
]

export function DebtsPage() {
  const a = useT()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab | null) ?? 'we-owe'

  return (
    <>
      <PageHeader title={a('Debts')} description={a('Who owes whom right now. Tap a row to see the details.')} />
      <div className="no-scrollbar mb-4 flex gap-1 overflow-x-auto rounded-xl bg-stone-200/70 p-1 sm:w-fit sm:rounded-lg" role="tablist">
        {TABS.map((item) => (
          <button
            key={item.value}
            role="tab"
            aria-selected={tab === item.value}
            onClick={() => setParams({ tab: item.value === 'we-owe' ? null : item.value })}
            className={cx('h-9 shrink-0 rounded-lg px-3 text-[13px] whitespace-nowrap sm:h-8 sm:rounded-md', tab === item.value ? 'bg-white font-medium text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900')}
          >
            {a(item.label)}
          </button>
        ))}
      </div>
      {tab === 'customers' ? <CustomerDebts /> : <SupplierDebts side={tab === 'we-owe' ? 'creditors' : 'debtors'} />}
    </>
  )
}

function SupplierDebts({ side }: { side: 'creditors' | 'debtors' }) {
  const a = useT()
  const balances = useApi<SupplierBalance[]>(`/balances/suppliers?side=${side}&limit=100`)
  if (balances.error) return <ErrorNote message={balances.error} onRetry={balances.reload} />
  if (!balances.data) return <Loading />
  const total = balances.data.reduce((sum, row) => sum + Math.abs(Number(row.balance)), 0)
  return (
    <>
      <div className="mb-4">
        <Stat label={side === 'creditors' ? a('Total we owe') : a('Total owed to us')} value={tmt(total)} tone={side === 'creditors' ? 'red' : 'green'} />
      </div>
      <Card padded={false}>
        {balances.data.length === 0 ? (
          <EmptyState title={side === 'creditors' ? a('You owe no supplier anything') : a('No supplier owes you anything')} />
        ) : (
          <ul className="divide-y divide-stone-100">
            {balances.data.map((row) => (
              <li key={row.id}>
                <Link to={`/admin/suppliers/${row.id}`} className="flex items-center justify-between gap-3 px-4 py-3.5 active:bg-stone-50 sm:px-5 sm:hover:bg-stone-50">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-stone-900">{row.name}</p>
                    {row.phone && <p className="truncate text-xs text-stone-500">{row.phone}</p>}
                  </div>
                  <div className="flex flex-none items-center gap-2">
                    <span className={cx('text-sm font-semibold', side === 'creditors' ? 'text-red-700' : 'text-emerald-700')}>{tmt(Math.abs(Number(row.balance)))}</span>
                    <Icon name="right" size={16} className="text-stone-400" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}

function CustomerDebts() {
  const a = useT()
  const debts = useApi<CustomerDebt[]>('/balances/customers?limit=100')
  if (debts.error) return <ErrorNote message={debts.error} onRetry={debts.reload} />
  if (!debts.data) return <Loading />
  const total = debts.data.reduce((sum, row) => sum + Number(row.owed), 0)
  return (
    <>
      <div className="mb-4">
        <Stat label={a('Unpaid by customers')} value={tmt(total)} tone="green" />
      </div>
      <Card padded={false}>
        {debts.data.length === 0 ? (
          <EmptyState title={a('Every confirmed order is paid')} description={a('Orders count once you confirm them.')} />
        ) : (
          <ul className="divide-y divide-stone-100">
            {debts.data.map((row) => (
              <li key={row.phone} className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                <div className="min-w-0">
                  <p className="truncate font-medium text-stone-900">{row.fullName}</p>
                  <p className="truncate text-xs text-stone-500">
                    <a href={`tel:${row.phone}`} className="underline-offset-2 active:underline">
                      {row.phone}
                    </a>
                    {' · '}
                    {row.orderIds.map((id) => `#${id}`).join(', ')}
                  </p>
                </div>
                <span className="flex-none text-sm font-semibold text-emerald-700">{tmt(row.owed)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}
