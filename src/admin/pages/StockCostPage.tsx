import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import { dateTime, ml, signedTmt, tmt } from '../format'
import { useT, type AdminKey } from '../i18n'
import { Stat } from '../money'
import type { StockCostMove, StockCostRow } from '../types'
import { Badge, Button, Card, cx, EmptyState, errorText, ErrorNote, Field, Input, Loading, Modal, PageHeader, useApi, useUi } from '../ui'

const SOURCE_LABEL: Record<StockCostMove['source'], AdminKey> = {
  OPENING: 'Starting stock',
  INVOICE: 'Purchase',
  ORDER: 'Order',
  RETURN: 'Return',
  ADJUSTMENT: 'Stock change',
  REVALUE: 'Cost set',
}

export function StockCostPage() {
  const a = useT()
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])
  const rows = useApi<StockCostRow[]>(`/stock-cost?limit=100${term ? `&search=${encodeURIComponent(term)}` : ''}`)
  const summary = useApi<{ totalQuantityMl: number; totalValue: string }>('/stock-cost/summary')
  const [open, setOpen] = useState<StockCostRow | null>(null)
  const uncosted = (rows.data ?? []).filter((row) => row.quantityMl > 0 && Number(row.value) === 0).length

  return (
    <>
      <PageHeader title={a('Stock value')} description={a('What the perfume on the shelf cost you, at the average price per ml.')} />
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Stat label={a('Stock value')} value={summary.data ? tmt(summary.data.totalValue) : '…'} />
        <Stat label={a('On the shelf')} value={summary.data ? ml(summary.data.totalQuantityMl) : '…'} />
      </div>
      {uncosted > 0 && (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:rounded-md">
          {a('{n} {n|perfume has|perfumes have} stock with no cost yet. Open one and set what it cost you.', { n: uncosted })}
        </p>
      )}
      <Input type="search" placeholder={a('Search perfume')} value={search} onChange={(event) => setSearch(event.target.value)} className="mb-4 w-full sm:w-72" aria-label={a('Search perfume')} />
      {rows.error && <ErrorNote message={rows.error} onRetry={rows.reload} />}
      {rows.loading && !rows.data && <Loading />}
      {rows.data && (
        <Card padded={false}>
          {rows.data.length === 0 ? (
            <EmptyState title={a('No perfume matches your search')} />
          ) : (
            <ul className="divide-y divide-stone-100">
              {rows.data.map((row) => (
                <li key={row.id}>
                  <button type="button" onClick={() => setOpen(row)} className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-stone-50 sm:px-5 sm:hover:bg-stone-50">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate font-medium text-stone-900">
                        {row.name}
                        {row.quantityMl > 0 && Number(row.value) === 0 && <Badge tone="amber">{a('No cost')}</Badge>}
                      </p>
                      <p className="truncate text-xs text-stone-500">
                        {ml(row.quantityMl)} · {a('{price}/ml', { price: tmt(Number(row.averageCostPerMl).toFixed(2)) })}
                      </p>
                    </div>
                    <span className="flex-none text-sm font-semibold">{tmt(row.value)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      <CostModal
        row={open}
        onClose={() => setOpen(null)}
        onChanged={() => {
          rows.reload()
          summary.reload()
        }}
      />
    </>
  )
}

function CostModal({ row, onClose, onChanged }: { row: StockCostRow | null; onClose: () => void; onChanged: () => void }) {
  const a = useT()
  const { toast } = useUi()
  const moves = useApi<StockCostMove[]>(row ? `/stock-cost/${row.id}/movements?limit=50` : null)
  const [price, setPrice] = useState('')
  const [busy, setBusy] = useState(false)
  const canRevalue = !!row && row.quantityMl > 0 && Number(row.value) === 0

  useEffect(() => setPrice(''), [row])

  const revalue = async () => {
    if (!row || !(Number(price) > 0)) return toast(a('Enter the price per ml above zero.'), 'error')
    setBusy(true)
    try {
      await api(`/stock-cost/${row.id}/revalue`, { method: 'POST', body: { pricePerMl: Number(price) } })
      toast(a('Cost saved.'))
      onChanged()
      onClose()
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={!!row} title={row?.name ?? ''} description={row ? `${ml(row.quantityMl)} · ${tmt(row.value)}` : undefined} onClose={onClose}>
      {canRevalue && (
        <div className="mb-5 flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
          <p className="text-sm text-amber-900">{a('This stock was on the shelf before costs were tracked. Enter what one ml cost you; it is set once.')}</p>
          <div className="flex items-end gap-2">
            <Field label={a('Price per ml (TMT)')} htmlFor="revalue-price" className="flex-1">
              <Input id="revalue-price" type="number" inputMode="decimal" min={0} step="0.0001" value={price} onChange={(event) => setPrice(event.target.value)} />
            </Field>
            <Button variant="primary" loading={busy} onClick={() => void revalue()}>
              {a('Set cost')}
            </Button>
          </div>
        </div>
      )}
      <p className="mb-2 text-[13px] font-medium text-stone-700">{a('History')}</p>
      {moves.loading && <Loading />}
      {moves.data && moves.data.length === 0 && <p className="text-sm text-stone-500">{a('No movements yet.')}</p>}
      {moves.data && moves.data.length > 0 && (
        <ul className="divide-y divide-stone-100 overflow-hidden rounded-lg border border-stone-200/80">
          {moves.data.map((move) => (
            <li key={move.id} className={cx('flex items-center justify-between gap-3 px-3 py-2.5', move.isVoid && 'opacity-50')}>
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {a(SOURCE_LABEL[move.source])} <span className="font-normal text-stone-500">#{move.sourceId}</span>
                  {move.isVoid && <span className="ml-1.5 text-xs text-stone-500">({a('voided')})</span>}
                </p>
                <p className="text-xs text-stone-500">{dateTime(move.createdAt)}</p>
              </div>
              <div className="flex-none text-right">
                <p className="text-sm">
                  {move.quantityMl > 0 ? '+' : ''}
                  {move.quantityMl !== 0 ? ml(move.quantityMl) : ''} {signedTmt(move.value)}
                </p>
                <p className="text-xs text-stone-500">
                  {ml(move.quantityAfterMl)} · {tmt(move.valueAfter)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
