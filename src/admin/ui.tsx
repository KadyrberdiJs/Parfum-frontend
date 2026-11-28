// Small, consistent building blocks for the admin panel (Tailwind).
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { getMessages } from '../i18n'
import { api, ApiError } from '../lib/api'
import { Icon, type IconName } from '../components/Icon'
import { useT } from './i18n'

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ')

// ───────────── Buttons

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
  loading?: boolean
  icon?: IconName
}

export function Button({ variant = 'secondary', size = 'md', loading, icon, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-[colors,transform] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 whitespace-nowrap sm:rounded-md',
        size === 'sm' ? 'h-9 px-3 text-[13px] sm:h-8' : 'h-11 px-4 text-sm sm:h-10',
        variant === 'primary' && 'bg-brand-600 text-white hover:bg-brand-700',
        variant === 'secondary' && 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-50',
        variant === 'ghost' && 'text-stone-600 hover:bg-stone-100 hover:text-stone-900',
        variant === 'danger' && 'border border-red-200 bg-white text-red-700 hover:bg-red-50',
        className,
      )}
    >
      {loading ? <Spinner small /> : icon ? <Icon name={icon} size={16} /> : null}
      {children}
    </button>
  )
}

export function IconButton({ label, icon, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: IconName }) {
  return (
    <button {...rest} aria-label={label} title={label} className={cx('inline-flex h-10 w-10 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-900 active:bg-stone-100 disabled:opacity-30 disabled:hover:bg-transparent sm:h-8 sm:w-8 sm:rounded-md', className)}>
      <Icon name={icon} size={16} />
    </button>
  )
}

// ───────────── Form controls

const control = 'w-full rounded-lg border border-stone-300 bg-white px-3 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:bg-stone-50 sm:rounded-md sm:text-sm'

export function Field({ label, htmlFor, hint, error, children, className }: { label: string; htmlFor?: string; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-[13px] font-medium text-stone-700">
        {label}
      </label>
      {children}
      {error ? <p className="text-xs text-red-700">{error}</p> : hint ? <p className="text-xs text-stone-500">{hint}</p> : null}
    </div>
  )
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cx(control, 'h-11 sm:h-10', className)} />
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={cx(control, 'min-h-[96px] py-2.5 leading-relaxed sm:min-h-[84px] sm:py-2', className)} />
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={cx(control, 'h-11 pr-8 sm:h-10', className)}>
      {children}
    </select>
  )
}

// A switch; without a visible label it is announced as "Visible on the website".
export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (value: boolean) => void; label: string; description?: string }) {
  const a = useT()
  return (
    <label className="flex cursor-pointer items-start gap-3" title={label ? undefined : checked ? a('Visible — click to hide') : a('Hidden — click to show')}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label ? undefined : a('Visible on the website')}
        onClick={() => onChange(!checked)}
        className={cx('relative mt-0.5 inline-flex h-6 w-11 flex-none rounded-full transition-colors sm:h-5 sm:w-9', checked ? 'bg-brand-600' : 'bg-stone-300')}
      >
        <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform sm:h-4 sm:w-4', checked ? 'translate-x-[22px] sm:translate-x-[18px]' : 'translate-x-0.5')} />
      </button>
      {label && (
        <span className="flex flex-col">
          <span className="text-sm text-stone-800">{label}</span>
          {description && <span className="text-xs text-stone-500">{description}</span>}
        </span>
      )}
    </label>
  )
}

// ───────────── Text in three languages

// English is the main text; Turkmen and Russian are optional and fall back to English on the website.
export type Trio = { en: string; tk: string; ru: string }
export const EMPTY_TRIO: Trio = { en: '', tk: '', ru: '' }
const LANGS: Array<{ code: keyof Trio; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'tk', label: 'TM' },
  { code: 'ru', label: 'RU' },
]

/** Reads field, fieldTk and fieldRu of an API object into a Trio. */
export function trio(source: object | null | undefined, field: string): Trio {
  const values = (source ?? {}) as Record<string, unknown>
  const read = (key: string) => (typeof values[key] === 'string' ? (values[key] as string) : '')
  return { en: read(field), tk: read(`${field}Tk`), ru: read(`${field}Ru`) }
}

/** The request body for a Trio: { field, fieldTk, fieldRu }; empty translations are cleared with null. */
export function trioBody(field: string, value: Trio, emptyEnglish: string | null | undefined = null) {
  return { [field]: value.en.trim() || emptyEnglish, [`${field}Tk`]: value.tk.trim() || null, [`${field}Ru`]: value.ru.trim() || null }
}

export const sameTrio = (a: Trio, b: Trio) => a.en === b.en && a.tk === b.tk && a.ru === b.ru

export function TranslatedField({ label, id, value, onChange, multiline, rows = 3, maxLength, placeholder, hint, error, className }: { label: string; id: string; value: Trio; onChange: (value: Trio) => void; multiline?: boolean; rows?: number; maxLength?: number; placeholder?: string; hint?: ReactNode; error?: string; className?: string }) {
  const a = useT()
  // English is required, so the field opens on it; TM and RU are filled in from the tabs.
  const [lang, setLang] = useState<keyof Trio>('en')
  const text = value[lang]
  const set = (next: string) => onChange({ ...value, [lang]: next })
  const fallback = lang === 'en' ? placeholder : value.en ? a('Empty: “{text}” (English) is shown', { text: value.en.length > 40 ? `${value.en.slice(0, 40)}…` : value.en }) : a('Empty: the English text is shown')
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium text-stone-700">
          {label}
        </label>
        <div className="flex rounded-md bg-stone-100 p-0.5" role="tablist" aria-label={a('Language of this text')}>
          {LANGS.map((option) => (
            <button
              key={option.code}
              type="button"
              role="tab"
              aria-selected={lang === option.code}
              onClick={() => setLang(option.code)}
              className={cx('relative h-7 min-w-9 rounded px-2 text-[11px] font-semibold tracking-wide sm:h-6', lang === option.code ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800')}
            >
              {option.label}
              <span aria-hidden="true" className={cx('absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full', value[option.code].trim() ? 'bg-emerald-500' : option.code === 'en' ? 'bg-transparent' : 'bg-stone-300')} />
            </button>
          ))}
        </div>
      </div>
      {multiline ? (
        <Textarea id={id} rows={rows} maxLength={maxLength} lang={lang} placeholder={fallback} value={text} onChange={(event) => set(event.target.value)} />
      ) : (
        <Input id={id} maxLength={maxLength} lang={lang} placeholder={fallback} value={text} onChange={(event) => set(event.target.value)} />
      )}
      {error ? <p className="text-xs text-red-700">{error}</p> : hint ? <p className="text-xs text-stone-500">{hint}</p> : null}
    </div>
  )
}

// ───────────── Layout pieces

export function PageHeader({ title, description, actions, back }: { title: string; description?: string; actions?: ReactNode; back?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-4">
      <div className="min-w-0">
        {back}
        <h1 className="text-xl font-semibold tracking-tight text-stone-900">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-[13px] text-stone-500 sm:text-sm">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Card({ title, description, actions, children, className, padded = true }: { title?: string; description?: string; actions?: ReactNode; children: ReactNode; className?: string; padded?: boolean }) {
  return (
    <section className={cx('rounded-xl border border-stone-200/90 bg-white sm:rounded-lg', className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] font-semibold text-stone-900">{title}</h2>}
            {description && <p className="mt-0.5 text-[13px] text-stone-500">{description}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={padded ? 'p-4 sm:p-5' : ''}>{children}</div>
    </section>
  )
}

const TONES = {
  neutral: 'bg-stone-100 text-stone-700',
  amber: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  blue: 'bg-sky-50 text-sky-800 ring-1 ring-sky-200',
  green: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
  red: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  brand: 'bg-brand-50 text-brand-800 ring-1 ring-brand-100',
} as const

export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap', TONES[tone])}>{children}</span>
}

export function Spinner({ small }: { small?: boolean }) {
  return <span aria-hidden="true" className={cx('inline-block animate-spin rounded-full border-2 border-current border-t-transparent', small ? 'h-3.5 w-3.5' : 'h-5 w-5')} />
}

export function Loading({ label }: { label?: string }) {
  const a = useT()
  return (
    <div className="flex items-center gap-3 py-16 text-sm text-stone-500 justify-center" role="status">
      <Spinner />
      {label ?? a('Loading…')}
    </div>
  )
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <p className="text-sm font-medium text-stone-800">{title}</p>
      {description && <p className="max-w-sm text-sm text-stone-500">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const a = useT()
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 sm:rounded-md">
      <span>{message}</span>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          {a('Try again')}
        </Button>
      )}
    </div>
  )
}

// ───────────── Modal (bottom sheet on mobile, dialog on desktop)

export function Modal({ open, title, description, onClose, children, footer, wide }: { open: boolean; title: string; description?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const a = useT()
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <button aria-label={a('Close')} className="absolute inset-0 bg-stone-900/45 backdrop-blur-[1px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          'animate-sheet-up sm:animate-none relative flex max-h-[90dvh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:max-h-[92vh] sm:rounded-xl',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg',
        )}
      >
        <div className="flex justify-center pb-0.5 pt-2.5 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-stone-300" aria-hidden="true" />
        </div>
        <header className="flex items-start justify-between gap-3 border-b border-stone-100 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-stone-900">{title}</h2>
            {description && <p className="mt-0.5 text-[13px] text-stone-500">{description}</p>}
          </div>
          <IconButton label={a('Close')} icon="close" onClick={onClose} className="-mr-1 -mt-1 flex-none" />
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 sm:py-5">{children}</div>
        {footer && (
          <footer className="flex flex-col-reverse gap-2 border-t border-stone-100 bg-white px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:flex-row sm:justify-end sm:px-5 sm:py-3 [&>button]:w-full sm:[&>button]:w-auto">
            {footer}
          </footer>
        )}
      </div>
    </div>
  )
}

// ───────────── Toasts and confirmations

type Toast = { id: number; message: string; tone: 'success' | 'error' }
type ConfirmOptions = { title: string; message: string; confirmLabel?: string; danger?: boolean }

const UiContext = createContext<{
  toast: (message: string, tone?: Toast['tone']) => void
  confirm: (options: ConfirmOptions) => Promise<boolean>
} | null>(null)

export function AdminUiProvider({ children }: { children: ReactNode }) {
  const a = useT()
  const [toasts, setToasts] = useState<Toast[]>([])
  const [pending, setPending] = useState<(ConfirmOptions & { resolve: (value: boolean) => void }) | null>(null)
  const nextId = useRef(1)

  const toast = useCallback((message: string, tone: Toast['tone'] = 'success') => {
    const id = nextId.current++
    setToasts((current) => [...current, { id, message, tone }])
    window.setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), tone === 'error' ? 6000 : 3500)
  }, [])

  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...options, resolve })), [])
  const settle = (value: boolean) => {
    pending?.resolve(value)
    setPending(null)
  }

  return (
    <UiContext.Provider value={{ toast, confirm }}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[60] flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:w-[380px] lg:bottom-4"
        aria-live="polite"
      >
        {toasts.map((item) => (
          <div key={item.id} className={cx('pointer-events-auto rounded-xl px-4 py-3 text-sm shadow-lg sm:rounded-md', item.tone === 'error' ? 'bg-red-700 text-white' : 'bg-stone-900 text-white')}>
            {item.message}
          </div>
        ))}
      </div>
      <Modal
        open={!!pending}
        title={pending?.title ?? ''}
        onClose={() => settle(false)}
        footer={
          <>
            <Button onClick={() => settle(false)}>{a('Cancel')}</Button>
            <Button variant={pending?.danger ? 'danger' : 'primary'} onClick={() => settle(true)} autoFocus>
              {pending?.confirmLabel ?? a('Confirm')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-stone-600">{pending?.message}</p>
      </Modal>
    </UiContext.Provider>
  )
}

export function useUi() {
  const value = useContext(UiContext)
  if (!value) throw new Error('useUi must be used inside AdminUiProvider')
  return value
}

// API messages arrive already translated (the request carries the chosen language).
export function errorText(error: unknown) {
  return error instanceof ApiError || error instanceof Error ? error.message : getMessages().errors.generic
}

// ───────────── Data

export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(!!path)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    api<T>(path, { signal: controller.signal })
      .then((result) => setData(result))
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) setError(errorText(caught))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [path, version])

  const reload = useCallback(() => setVersion((value) => value + 1), [])
  return { data, setData, error, loading, reload }
}

// ───────────── Image picker

export function ImagePicker({ url, label, onUpload, onRemove, aspect = 'aspect-[4/5]', hint }: { url: string | null | undefined; label: string; onUpload: (file: File) => Promise<void>; onRemove?: () => Promise<void>; aspect?: string; hint?: string }) {
  const a = useT()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const { toast } = useUi()

  const run = async (task: () => Promise<void>) => {
    setBusy(true)
    try {
      await task()
    } catch (caught) {
      toast(errorText(caught), 'error')
    } finally {
      setBusy(false)
    }
  }
  const take = (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return toast(a('Choose a JPEG, PNG, WebP or AVIF image.'), 'error')
    if (file.size > 10 * 1024 * 1024) return toast(a('Images can be at most 10 MB.'), 'error')
    void run(() => onUpload(file))
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-stone-700">{label}</span>
      <div
        className={cx('relative overflow-hidden rounded-md border bg-stone-50', aspect, dragging ? 'border-brand-500 ring-2 ring-brand-100' : 'border-stone-200')}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          take(event.dataTransfer.files[0])
        }}
      >
        {url ? (
          <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <button type="button" onClick={() => input.current?.click()} className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center text-xs text-stone-500 hover:bg-stone-100">
            <Icon name="plus" size={18} />
            <span>{a('Drop an image or click to upload')}</span>
          </button>
        )}
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70">
            <Spinner />
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button type="button" size="sm" onClick={() => input.current?.click()} disabled={busy}>
          {url ? a('Replace') : a('Upload')}
        </Button>
        {url && onRemove && (
          <Button type="button" size="sm" variant="ghost" onClick={() => void run(onRemove)} disabled={busy}>
            {a('Remove')}
          </Button>
        )}
      </div>
      {hint && <p className="text-xs text-stone-500">{hint}</p>}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="hidden" onChange={(event) => {
        take(event.target.files?.[0])
        event.target.value = ''
      }} />
    </div>
  )
}

export function slugify(text: string) {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
}

export { cx }
