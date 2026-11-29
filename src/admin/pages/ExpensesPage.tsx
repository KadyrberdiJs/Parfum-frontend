import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import { useI18n } from '../../i18n'
import { dateTime, tmt } from '../format'
import { useT } from '../i18n'
import { isPositiveAmount, MoneyInput, RegisterSelect, ShopSelect, useRegisters, useShopChoice, VoidModal } from '../money'
import type { Expense, ExpenseCategory } from '../types'
import { Badge, Button, Card, EmptyState, errorText, ErrorNote, Field, IconButton, Input, Loading, Modal, PageHeader, Select, Toggle, useApi, useUi } from '../ui'

export function categoryName(category: ExpenseCategory | undefined, locale: string) {
  if (!category) return ''
  if (locale === 'tk') return category.nameTk || category.name
  if (locale === 'ru') return category.nameRu || category.name
  return category.name
}

export function ExpensesPage() {
  const a = useT()
  const { locale } = useI18n()
  const [showVoided, setShowVoided] = useState(false)
  const [categoryId, setCategoryId] = useState('')
  const query = new URLSearchParams({ limit: '100', ...(showVoided ? { includeVoided: 'true' } : {}), ...(categoryId ? { categoryId } : {}) })
  const expenses = useApi<Expense[]>(`/expenses?${query}`)
  const categories = useApi<ExpenseCategory[]>('/expense-categories?includeInactive=true')
  const registers = useRegisters()
  const [adding, setAdding] = useState(false)
  const [managing, setManaging] = useState(false)
  const [voiding, setVoiding] = useState<Expense | null>(null)

  const category = (id: number) => categories.data?.find((item) => item.id === id)
  const registerName = (id: number) => registers.data?.find((register) => register.id === id)?.name ?? `#${id}`
  const shownTotal = (expenses.data ?? []).filter((expense) => !expense.voidedAt).reduce((sum, expense) => sum + Number(expense.amount), 0)

  return (
    <>
      <PageHeader
        title={a('Expenses')}
        description={a('Rent, salaries and other money that leaves a register without buying stock.')}
        actions={
          <>
            <Button onClick={() => setManaging(true)}>{a('Categories')}</Button>
            <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>
              {a('Add expense')}
            </Button>
          </>
        }
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} aria-label={a('Category')} className="sm:w-64">
          <option value="">{a('All categories')}</option>
          {(categories.data ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {categoryName(item, locale)}
            </option>
          ))}
        </Select>
        <Toggle checked={showVoided} onChange={setShowVoided} label={a('Show voided')} />
      </div>
      {expenses.error && <ErrorNote message={expenses.error} onRetry={expenses.reload} />}
      {expenses.loading && !expenses.data && <Loading />}
      {expenses.data && (
        <Card padded={false}>
          {expenses.data.length === 0 ? (
            <EmptyState title={a('No expenses yet')} />
          ) : (
            <>
              <ul className="divide-y divide-stone-100">
                {expenses.data.map((expense) => (
                  <li key={expense.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate text-sm font-medium text-stone-900">
                        {categoryName(category(expense.categoryId), locale)}
                        {expense.voidedAt && <Badge>{a('Voided')}</Badge>}
                      </p>
                      <p className="truncate text-xs text-stone-500">
                        {registerName(expense.cashRegisterId)} · {dateTime(expense.createdAt)}
                        {expense.note ? ` · ${expense.note}` : ''}
                        {expense.voidReason ? ` · ${expense.voidReason}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-none items-center gap-1">
                      <span className={expense.voidedAt ? 'text-sm text-stone-400 line-through' : 'text-sm font-semibold'}>{tmt(expense.amount)}</span>
                      {!expense.voidedAt && <IconButton label={a('Void')} icon="close" onClick={() => setVoiding(expense)} />}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between border-t border-stone-100 px-4 py-3 text-sm font-medium sm:px-5">
                <span>{a('Total shown')}</span>
                <span>{tmt(shownTotal)}</span>
              </div>
            </>
          )}
        </Card>
      )}
      <AddExpenseModal open={adding} categories={(categories.data ?? []).filter((item) => item.isActive)} onClose={() => setAdding(false)} onDone={expenses.reload} onManageCategories={() => setManaging(true)} />
      <CategoriesModal open={managing} categories={categories.data ?? []} onClose={() => setManaging(false)} onChanged={categories.reload} />
      <VoidModal
        open={!!voiding}
        title={a('Void expense of {amount}?', { amount: voiding ? tmt(voiding.amount) : '' })}
        message={a('The money goes back into its register. The expense stays in the list as voided.')}
        path={`/expenses/${voiding?.id}/void`}
        onClose={() => setVoiding(null)}
        onDone={expenses.reload}
      />
    </>
  )
}

function AddExpenseModal({ open, categories, onClose, onDone, onManageCategories }: { open: boolean; categories: ExpenseCategory[]; onClose: () => void; onDone: () => void; onManageCategories: () => void }) {
  const a = useT()
  const { locale } = useI18n()
  const { toast } = useUi()
  const registers = useRegisters()
  const [registerId, setRegisterId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const register = registers.list.find((item) => item.id === Number(registerId))
  const shopCategories = categories.filter((item) => !register || item.shopId === register.shopId)

  useEffect(() => {
    if (!open) return
    setAmount('')
    setNote('')
    registers.reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    if (!registerId && registers.list.length === 1) setRegisterId(String(registers.list[0].id))
  }, [registers.list, registerId])

  const submit = async () => {
    if (!registerId) return toast(a('Choose a cash register.'), 'error')
    if (!categoryId) return toast(a('Choose a category.'), 'error')
    if (!isPositiveAmount(amount)) return toast(a('Enter an amount above zero.'), 'error')
    setBusy(true)
    try {
      await api<Expense>('/expenses', { method: 'POST', body: { cashRegisterId: Number(registerId), categoryId: Number(categoryId), amount: Number(amount), note: note.trim() || undefined } })
      toast(a('Expense saved.'))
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
      title={a('Add expense')}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{a('Cancel')}</Button>
          <Button variant="primary" loading={busy} onClick={() => void submit()}>
            {a('Save expense')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <RegisterSelect registers={registers.list} value={registerId} onChange={setRegisterId} id="expense-register" />
        <Field
          label={a('Category')}
          htmlFor="expense-category"
          hint={
            shopCategories.length === 0 ? (
              <button type="button" className="text-brand-700 underline" onClick={onManageCategories}>
                {a('Add a category first')}
              </button>
            ) : undefined
          }
        >
          <Select id="expense-category" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
            <option value="">{a('Choose…')}</option>
            {shopCategories.map((item) => (
              <option key={item.id} value={item.id}>
                {categoryName(item, locale)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={a('Amount (TMT)')} htmlFor="expense-amount">
          <MoneyInput id="expense-amount" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <Field label={a('Note (optional)')} htmlFor="expense-note">
          <Input id="expense-note" maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

function CategoriesModal({ open, categories, onClose, onChanged }: { open: boolean; categories: ExpenseCategory[]; onClose: () => void; onChanged: () => void }) {
  const a = useT()
  const { locale } = useI18n()
  const { toast } = useUi()
  const shopChoice = useShopChoice()
  const [name, setName] = useState('')
  const [nameTk, setNameTk] = useState('')
  const [nameRu, setNameRu] = useState('')
  const [busy, setBusy] = useState(false)

  const add = async () => {
    if (name.trim().length < 2) return toast(a('Enter the category name (English).'), 'error')
    setBusy(true)
    try {
      await api<ExpenseCategory>('/expense-categories', { method: 'POST', body: { shopId: Number(shopChoice.shopId) || undefined, name: name.trim(), nameTk: nameTk.trim() || undefined, nameRu: nameRu.trim() || undefined } })
      setName('')
      setNameTk('')
      setNameRu('')
      onChanged()
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(false)
    }
  }

  const toggle = async (category: ExpenseCategory) => {
    try {
      await api(`/expense-categories/${category.id}`, { method: 'PATCH', body: { isActive: !category.isActive } })
      onChanged()
    } catch (caught) {
      toast(errorText(caught), 'error')
    }
  }

  return (
    <Modal open={open} title={a('Expense categories')} onClose={onClose}>
      <div className="flex flex-col gap-5">
        {categories.length > 0 && (
          <ul className="divide-y divide-stone-100 overflow-hidden rounded-lg border border-stone-200/80">
            {categories.map((category) => (
              <li key={category.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <span className={category.isActive ? 'text-sm' : 'text-sm text-stone-400 line-through'}>{categoryName(category, locale)}</span>
                <Button size="sm" variant="ghost" onClick={() => void toggle(category)}>
                  {category.isActive ? a('Hide') : a('Show')}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-col gap-3 rounded-lg bg-stone-50 p-3">
          <ShopSelect choice={shopChoice} id="category-shop" />
          <Field label={a('Name (English)')} htmlFor="category-name">
            <Input id="category-name" maxLength={60} placeholder="Rent" value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={a('Name (Turkmen)')} htmlFor="category-name-tk">
              <Input id="category-name-tk" maxLength={60} value={nameTk} onChange={(event) => setNameTk(event.target.value)} />
            </Field>
            <Field label={a('Name (Russian)')} htmlFor="category-name-ru">
              <Input id="category-name-ru" maxLength={60} value={nameRu} onChange={(event) => setNameRu(event.target.value)} />
            </Field>
          </div>
          <Button variant="primary" icon="plus" loading={busy} onClick={() => void add()}>
            {a('Add category')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
