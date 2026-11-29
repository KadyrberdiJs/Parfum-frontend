import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { dateTime, LEDGER_SOURCE, signedTmt, tmt } from '../format'
import { useT } from '../i18n'
import { MoneyInput, ShopSelect, Stat, useShopChoice } from '../money'
import type { CashRegister, CashRegisterType, JournalRow } from '../types'
import { Badge, Button, Card, cx, EmptyState, errorText, ErrorNote, Field, Input, Loading, Modal, PageHeader, Select, Toggle, useApi, useUi } from '../ui'

export function CashPage() {
  const a = useT()
  const [showInactive, setShowInactive] = useState(false)
  const registers = useApi<CashRegister[]>(`/cash-registers${showInactive ? '?includeInactive=true' : ''}`)
  const [adding, setAdding] = useState(false)
  const total = (registers.data ?? []).reduce((sum, register) => sum + Number(register.balance), 0)

  return (
    <>
      <PageHeader
        title={a('Cash')}
        description={a('Every drawer and card account, with the money in it right now.')}
        actions={
          <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>
            {a('Add register')}
          </Button>
        }
      />
      {registers.error && <ErrorNote message={registers.error} onRetry={registers.reload} />}
      {registers.loading && !registers.data && <Loading />}
      {registers.data && (
        <>
          <div className="mb-4">
            <Stat label={a('Money in all registers')} value={tmt(total)} />
          </div>
          <Card padded={false}>
            {registers.data.length === 0 ? (
              <EmptyState title={a('No cash registers yet')} description={a('Add the cash drawer and the card terminal so payments and expenses have somewhere to go.')} />
            ) : (
              <ul className="divide-y divide-stone-100">
                {registers.data.map((register) => (
                  <li key={register.id}>
                    <Link to={`/admin/cash/${register.id}`} className="flex items-center justify-between gap-3 px-4 py-3.5 active:bg-stone-50 sm:px-5 sm:hover:bg-stone-50">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-stone-100 text-[11px] font-semibold text-stone-600">{register.type === 'CASH' ? 'TMT' : a('Card')}</span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 truncate font-medium text-stone-900">
                            {register.name}
                            {!register.isActive && <Badge>{a('Off')}</Badge>}
                          </p>
                          <p className="text-xs text-stone-500">{register.type === 'CASH' ? a('Cash') : a('Card')}</p>
                        </div>
                      </div>
                      <div className="flex flex-none items-center gap-2">
                        <span className="text-sm font-semibold">{tmt(register.balance)}</span>
                        <Icon name="right" size={16} className="text-stone-400" />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <div className="mt-4">
            <Toggle checked={showInactive} onChange={setShowInactive} label={a('Show switched-off registers')} />
          </div>
        </>
      )}
      <AddRegisterModal open={adding} onClose={() => setAdding(false)} onDone={registers.reload} />
    </>
  )
}

function AddRegisterModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const a = useT()
  const { toast } = useUi()
  const shopChoice = useShopChoice()
  const [name, setName] = useState('')
  const [type, setType] = useState<CashRegisterType>('CASH')
  const [opening, setOpening] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (name.trim().length < 2) return toast(a('Enter a name, e.g. Shop drawer.'), 'error')
    setBusy(true)
    try {
      await api<CashRegister>('/cash-registers', { method: 'POST', body: { shopId: Number(shopChoice.shopId) || undefined, name: name.trim(), type, openingBalance: opening ? Number(opening) : undefined } })
      toast(a('Register added.'))
      setName('')
      setOpening('')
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
      title={a('Add register')}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{a('Cancel')}</Button>
          <Button variant="primary" loading={busy} onClick={() => void submit()}>
            {a('Add register')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <ShopSelect choice={shopChoice} id="register-shop" />
        <Field label={a('Name')} htmlFor="register-name">
          <Input id="register-name" maxLength={60} placeholder={a('Shop drawer')} value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label={a('Type')} htmlFor="register-type">
          <Select id="register-type" value={type} onChange={(event) => setType(event.target.value as CashRegisterType)}>
            <option value="CASH">{a('Cash')}</option>
            <option value="CARD">{a('Card')}</option>
          </Select>
        </Field>
        <Field label={a('Money in it now (TMT)')} htmlFor="register-opening" hint={a('Leave empty if it starts empty.')}>
          <MoneyInput id="register-opening" value={opening} onChange={(event) => setOpening(event.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

export function CashRegisterPage({ registerId }: { registerId: number }) {
  const a = useT()
  const { toast } = useUi()
  const register = useApi<CashRegister>(`/cash-registers/${registerId}`)
  const journal = useApi<JournalRow[]>(`/cash-registers/${registerId}/journal?limit=100`)
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  const update = async (body: { name?: string; isActive?: boolean }) => {
    setBusy(true)
    try {
      register.setData(await api<CashRegister>(`/cash-registers/${registerId}`, { method: 'PATCH', body }))
      toast(a('Saved.'))
      setRenaming(false)
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (register.error) return <ErrorNote message={register.error} onRetry={register.reload} />
  if (!register.data) return <Loading />

  return (
    <>
      <PageHeader
        back={
          <Link to="/admin/cash" className="mb-2 hidden items-center gap-1 text-[13px] text-stone-500 hover:text-stone-900 lg:inline-flex">
            <Icon name="left" size={14} />
            {a('Cash')}
          </Link>
        }
        title={register.data.name}
        description={register.data.type === 'CASH' ? a('Cash') : a('Card')}
        actions={
          <>
            <Button
              icon="edit"
              onClick={() => {
                setName(register.data!.name)
                setRenaming(true)
              }}
            >
              {a('Rename')}
            </Button>
            <Button onClick={() => void update({ isActive: !register.data!.isActive })} loading={busy}>
              {register.data.isActive ? a('Switch off') : a('Switch on')}
            </Button>
          </>
        }
      />
      <div className="mb-5">
        <Stat label={a('Money in the register')} value={tmt(register.data.balance)} />
      </div>
      <Card title={a('Journal')} padded={false}>
        {journal.error && (
          <div className="p-4">
            <ErrorNote message={journal.error} onRetry={journal.reload} />
          </div>
        )}
        {!journal.data && !journal.error && <Loading />}
        {journal.data && journal.data.length === 0 && <EmptyState title={a('No money moved yet')} />}
        {journal.data && journal.data.length > 0 && (
          <ul className="divide-y divide-stone-100">
            {journal.data.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-stone-900">
                    {a(LEDGER_SOURCE[row.source])} <span className="font-normal text-stone-500">#{row.sourceId}</span>
                  </p>
                  <p className="truncate text-xs text-stone-500">
                    {dateTime(row.createdAt)}
                    {row.note ? ` · ${row.note}` : ''}
                  </p>
                </div>
                <div className="flex-none text-right">
                  <p className={cx('text-sm font-semibold', Number(row.amount) < 0 ? 'text-red-700' : 'text-emerald-700')}>{signedTmt(row.amount)}</p>
                  <p className="text-xs text-stone-500">{tmt(row.balanceAfter)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Modal
        open={renaming}
        title={a('Rename register')}
        onClose={() => setRenaming(false)}
        footer={
          <>
            <Button onClick={() => setRenaming(false)}>{a('Cancel')}</Button>
            <Button variant="primary" loading={busy} onClick={() => void update({ name: name.trim() })}>
              {a('Save')}
            </Button>
          </>
        }
      >
        <Field label={a('Name')} htmlFor="rename-register">
          <Input id="rename-register" maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
      </Modal>
    </>
  )
}
