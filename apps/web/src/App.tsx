import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import './App.css'

const API_ROOT = '/api/v1'
const MAX_AMOUNT_PAISE = 10_000_000
const DEMO_BANNER =
  'Demo money only — balances and transactions are fictional. No real money or payment methods are used.'
const INR_RUPEE_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

type User = { email: string }
type Account = { balancePaise: number }
type Transaction = {
  id?: string
  type: string
  amountPaise: number
  status?: string
  createdAt?: string
  created_at?: string
  direction?: string
  senderEmail?: string
  recipientEmail?: string
  sender?: { email?: string }
  recipient?: { email?: string }
  counterpartyEmail?: string
}
type TransactionPage = { items: Transaction[]; nextCursor?: string | null; hasMore?: boolean }
type ApiEnvelope<T> = { data: T }
type Route = '/' | '/activity' | '/add-funds' | '/transfer' | '/login' | '/register'
type ApiFailure = { code?: string; message?: string }

class ApiError extends Error {
  status: number
  code?: string

  constructor(status: number, error: ApiFailure = {}) {
    super(error.message || 'Something went wrong. Please try again.')
    this.name = 'ApiError'
    this.status = status
    this.code = error.code
  }
}

async function requestApi<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST'
    body?: unknown
    csrfToken?: string
    idempotencyKey?: string
    signal?: AbortSignal
  } = {},
): Promise<T> {
  const headers = new Headers()
  if (options.body !== undefined) headers.set('Content-Type', 'application/json')
  if (options.csrfToken) headers.set('X-CSRF-Token', options.csrfToken)
  if (options.idempotencyKey) headers.set('Idempotency-Key', options.idempotencyKey)

  let response: Response
  try {
    response = await fetch(`${API_ROOT}${path}`, {
      method: options.method || 'GET',
      credentials: 'same-origin',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    })
  } catch {
    if (options.signal?.aborted) throw new DOMException('The request was aborted.', 'AbortError')
    throw new Error("We couldn't reach the demo service. Check that the app is running and try again.")
  }

  if (response.status === 204) return undefined as T

  let payload: ApiEnvelope<T> | { error?: ApiFailure }
  try {
    payload = (await response.json()) as ApiEnvelope<T> | { error?: ApiFailure }
  } catch {
    throw new ApiError(response.status)
  }

  if (!response.ok) {
    const error = 'error' in payload ? payload.error : undefined
    throw new ApiError(response.status, error)
  }
  if (!('data' in payload)) throw new ApiError(response.status)
  return payload.data
}

function isAuthRoute(path: string): path is '/login' | '/register' {
  return path === '/login' || path === '/register'
}

function normalizeRoute(path: string): Route {
  if (path === '/dashboard') return '/'
  if (
    path === '/' ||
    path === '/activity' ||
    path === '/add-funds' ||
    path === '/transfer' ||
    path === '/login' ||
    path === '/register'
  ) {
    return path
  }
  return '/'
}

function formatINR(amountPaise: number | bigint): string {
  const parsedPaise = typeof amountPaise === 'bigint'
    ? amountPaise
    : Number.isSafeInteger(amountPaise) ? BigInt(amountPaise) : 0n
  const isNegative = parsedPaise < 0n
  const absolutePaise = isNegative ? -parsedPaise : parsedPaise
  const rupees = absolutePaise / 100n
  const paise = String(absolutePaise % 100n).padStart(2, '0')
  return `${isNegative ? '-' : ''}${INR_RUPEE_FORMATTER.format(rupees)}.${paise}`
}

function parseAmountPaise(raw: string): number | null {
  const value = raw.trim()
  if (!/^\d+(?:\.\d{0,2})?$/.test(value)) return null
  const [whole, fraction = ''] = value.split('.')
  try {
    const paise = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0') || '0')
    if (paise <= 0n || paise > BigInt(Number.MAX_SAFE_INTEGER)) return null
    return Number(paise)
  } catch {
    return null
  }
}

function amountError(raw: string): string | undefined {
  const value = raw.trim()
  if (!value) return 'Enter an amount.'
  if (/^\d+\.\d{3,}$/.test(value)) return 'Use no more than two decimal places.'
  const paise = parseAmountPaise(value)
  if (paise === null) return 'Enter a positive amount with no more than two decimal places.'
  if (paise > MAX_AMOUNT_PAISE) return 'Enter ₹100,000.00 or less per operation.'
  return undefined
}

function emailError(raw: string): string | undefined {
  const email = raw.trim()
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Enter a valid email address.'
  }
  return undefined
}

function apiMessage(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
  }
  switch (error.code) {
    case 'EMAIL_IN_USE':
      return 'An account with this email already exists.'
    case 'INVALID_CREDENTIALS':
    case 'AUTH_INVALID_CREDENTIALS':
      return 'Email or password is incorrect.'
    case 'RECIPIENT_NOT_FOUND':
    case 'USER_NOT_FOUND':
      return 'No demo account uses this email.'
    case 'SELF_TRANSFER':
      return 'You cannot transfer demo funds to your own account.'
    case 'INSUFFICIENT_FUNDS':
      return 'This transfer exceeds your available demo balance.'
    default:
      return error.message
  }
}

function getBalance(account: Account): number {
  return Number.isSafeInteger(account.balancePaise) && account.balancePaise >= 0
    ? account.balancePaise
    : 0
}

function Icon({ name }: { name: 'home' | 'activity' | 'plus' | 'send' | 'bank' | 'arrow' }) {
  const paths: Record<typeof name, ReactNode> = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    activity: <><path d="M3 12h4l3-8 4 16 3-8h4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
    bank: <><path d="m3 9 9-6 9 6" /><path d="M4 10h16M6 10v8m4-8v8m4-8v8m4-8v8M3 21h18M3 18h18" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
  }
  return (
    <svg aria-hidden="true" className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  )
}

function AppLink({
  href,
  onNavigate,
  children,
  className,
  ...props
}: {
  href: string
  onNavigate: (path: string) => void
  children: ReactNode
  className?: string
  [key: string]: unknown
}) {
  return (
    <a
      href={href}
      className={className}
      onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        onNavigate(href)
      }}
      {...props}
    >
      {children}
    </a>
  )
}

function DemoBanner() {
  return (
    <div className="demo-banner" role="note">
      <span className="demo-banner__mark" aria-hidden="true">!</span>
      <p>{DEMO_BANNER}</p>
    </div>
  )
}

const navigation = [
  { path: '/', label: 'Dashboard', short: 'Dashboard', icon: 'home' as const },
  { path: '/activity', label: 'Activity', short: 'Activity', icon: 'activity' as const },
  { path: '/add-funds', label: 'Add demo funds', short: 'Add funds', icon: 'plus' as const },
  { path: '/transfer', label: 'Transfer', short: 'Transfer', icon: 'send' as const },
]

function AppHeader({
  user,
  onSignOut,
  signingOut,
  onNavigate,
}: {
  user: User | null
  onSignOut: () => void
  signingOut: boolean
  onNavigate: (path: string) => void
}) {
  return (
    <header className="app-header">
      <AppLink href={user ? '/' : '/login'} onNavigate={onNavigate} className="brand">
        <span className="brand__mark"><Icon name="bank" /></span>
        <span>Demo Bank</span>
      </AppLink>
      <span className="simulated-badge">SIMULATED</span>
      {user && (
        <div className="account-menu">
          <span className="account-menu__email">{user.email}</span>
          <button className="button button--quiet sign-out" type="button" onClick={onSignOut} disabled={signingOut}>
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      )}
      {!user && (
        <span className="auth-header-caption">SIMULATED BANKING DEMO</span>
      )}
    </header>
  )
}

function DesktopSidebar({ route, onNavigate }: { route: Route; onNavigate: (path: string) => void }) {
  return (
    <aside className="desktop-sidebar" aria-label="Main navigation">
      <nav>
        {navigation.map((item) => (
          <AppLink
            key={item.path}
            href={item.path}
            onNavigate={onNavigate}
            className={`nav-link ${route === item.path ? 'is-active' : ''}`}
            aria-label={item.path === '/add-funds' ? 'Add funds' : item.label}
            aria-current={route === item.path ? 'page' : undefined}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </AppLink>
        ))}
      </nav>
      <div className="sidebar-note">
        <span className="sidebar-note__icon" aria-hidden="true">i</span>
        <p>Every balance here is fictional and stays inside this demo.</p>
      </div>
    </aside>
  )
}

function MobileBottomNav({ route, onNavigate }: { route: Route; onNavigate: (path: string) => void }) {
  return (
    <nav className="mobile-bottom-nav" aria-label="Main navigation">
      {navigation.map((item) => (
        <AppLink
          key={item.path}
          href={item.path}
          onNavigate={onNavigate}
          className={`mobile-nav-link ${route === item.path ? 'is-active' : ''}`}
          aria-current={route === item.path ? 'page' : undefined}
          aria-label={item.path === '/add-funds' ? 'Add funds' : item.label}
        >
          <Icon name={item.icon} />
          <span>{item.short}</span>
        </AppLink>
      ))}
    </nav>
  )
}

function TextField({
  id,
  label,
  value,
  onChange,
  onBlur,
  error,
  hint,
  type = 'text',
  autoComplete,
  inputMode,
  inputRef,
  autoFocus,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  error?: string
  hint?: string
  type?: string
  autoComplete?: string
  inputMode?: 'email' | 'decimal' | 'text'
  inputRef?: React.RefObject<HTMLInputElement | null>
  autoFocus?: boolean
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        ref={inputRef}
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        autoComplete={autoComplete}
        inputMode={inputMode}
        autoFocus={autoFocus}
        aria-invalid={Boolean(error)}
        aria-describedby={[hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined}
      />
      {hint && <span className="field-hint" id={`${id}-hint`}>{hint}</span>}
      {error && <span className="field-error" id={`${id}-error`}><span aria-hidden="true">!</span>{error}</span>}
    </div>
  )
}

function AmountField({
  value,
  onChange,
  onBlur,
  error,
  hint,
  disabled,
  inputRef,
}: {
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  error?: string
  hint?: string
  disabled?: boolean
  inputRef?: React.RefObject<HTMLInputElement | null>
}) {
  return (
    <div className="field">
      <label htmlFor="amount">Amount</label>
      <div className={`amount-input ${error ? 'amount-input--error' : ''}`}>
        <span aria-hidden="true">₹</span>
        <input
          ref={inputRef}
          id="amount"
          name="amount"
          type="text"
          inputMode="decimal"
          placeholder="0.00"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={['amount-hint', error ? 'amount-error' : ''].filter(Boolean).join(' ')}
        />
      </div>
      {hint && <span className="field-hint" id="amount-hint">{hint}</span>}
      {error && <span className="field-error" id="amount-error"><span aria-hidden="true">!</span>{error}</span>}
    </div>
  )
}

function RecipientEmailField({
  value,
  onChange,
  onBlur,
  error,
  currentEmail,
  inputRef,
}: {
  value: string
  onChange: (value: string) => void
  onBlur: () => void
  error?: string
  currentEmail: string
  inputRef: React.RefObject<HTMLInputElement | null>
}) {
  const [suggestions, setSuggestions] = useState<Array<{ email: string }>>([])
  const [loading, setLoading] = useState(false)
  const [lookupError, setLookupError] = useState(false)
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [hasSearched, setHasSearched] = useState(false)
  const skipLookupAfterSelection = useRef(false)
  const listboxId = 'recipient-suggestions'
  const query = value.trim().toLowerCase()

  useEffect(() => {
    if (skipLookupAfterSelection.current) {
      skipLookupAfterSelection.current = false
      setSuggestions([])
      setOpen(false)
      setHasSearched(false)
      return
    }

    if (query.length < 3) {
      setSuggestions([])
      setOpen(false)
      setLoading(false)
      setLookupError(false)
      setHasSearched(false)
      setActiveIndex(-1)
      return
    }

    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setLoading(true)
      setLookupError(false)
      void requestApi<{ suggestions: Array<{ email: string }> }>(
        `/recipients/suggestions?prefix=${encodeURIComponent(query)}`,
        { signal: controller.signal },
      ).then((result) => {
        setSuggestions(result.suggestions)
        setHasSearched(true)
        setOpen(document.activeElement === inputRef.current)
        setActiveIndex(-1)
      }).catch((error: unknown) => {
        if (error instanceof Error && error.name === 'AbortError') return
        setSuggestions([])
        setLookupError(true)
        setHasSearched(true)
        setOpen(false)
      }).finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    }, 300)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  function chooseSuggestion(email: string) {
    skipLookupAfterSelection.current = true
    onChange(email)
    setOpen(false)
    setActiveIndex(-1)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' && suggestions.length > 0) {
      event.preventDefault()
      setOpen(true)
      setActiveIndex((index) => (index + 1) % suggestions.length)
    } else if (event.key === 'ArrowUp' && suggestions.length > 0) {
      event.preventDefault()
      setOpen(true)
      setActiveIndex((index) => index <= 0 ? suggestions.length - 1 : index - 1)
    } else if (event.key === 'Enter' && open && activeIndex >= 0) {
      event.preventDefault()
      chooseSuggestion(suggestions[activeIndex].email)
    } else if (event.key === 'Escape') {
      setOpen(false)
      setActiveIndex(-1)
    } else if (event.key === 'Tab') {
      setOpen(false)
      setActiveIndex(-1)
    }
  }

  const visibleSuggestions = suggestions.filter(
    (suggestion) => suggestion.email.toLowerCase() !== currentEmail.toLowerCase(),
  )

  return (
    <div className="field recipient-field">
      <label htmlFor="recipient-email">Recipient email</label>
      <div className="recipient-suggestions-wrap">
        <input
          ref={inputRef}
          id="recipient-email"
          name="recipientEmail"
          type="email"
          inputMode="email"
          autoComplete="off"
          value={value}
          onChange={(event) => {
            onChange(event.target.value)
            setOpen(false)
            setActiveIndex(-1)
          }}
          onBlur={onBlur}
          onFocus={() => {
            if (query.length >= 3 && suggestions.length > 0) setOpen(true)
          }}
          onKeyDown={handleKeyDown}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && visibleSuggestions.length > 0}
          aria-controls={listboxId}
          aria-activedescendant={activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={['recipient-email-hint', error ? 'recipient-email-error' : ''].filter(Boolean).join(' ')}
        />
        {open && visibleSuggestions.length > 0 && (
          <ul className="recipient-suggestions" id={listboxId} role="listbox" aria-label="Matching demo accounts">
            {visibleSuggestions.map((suggestion, index) => (
              <li
                id={`${listboxId}-option-${index}`}
                key={suggestion.email}
                role="option"
                aria-selected={activeIndex === index}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => chooseSuggestion(suggestion.email)}
              >
                {suggestion.email}
              </li>
            ))}
          </ul>
        )}
      </div>
      <span className="field-hint" id="recipient-email-hint">
        Enter an email for a registered demo account. Suggestions appear after 3 characters.
      </span>
      {error && <span className="field-error" id="recipient-email-error"><span aria-hidden="true">!</span>{error}</span>}
      <span className="visually-hidden" role="status" aria-live="polite">
        {loading ? 'Searching demo accounts…' : lookupError
          ? 'Suggestions are unavailable. You can still enter the email.'
          : hasSearched && visibleSuggestions.length === 0
            ? 'No matching demo accounts.'
            : visibleSuggestions.length > 0
              ? `${visibleSuggestions.length} matching demo account${visibleSuggestions.length === 1 ? '' : 's'} available.`
              : ''}
      </span>
    </div>
  )
}

function PrimaryButton({
  children,
  disabled,
  type = 'submit',
  className = '',
  onClick,
}: {
  children: ReactNode
  disabled?: boolean
  type?: 'button' | 'submit'
  className?: string
  onClick?: () => void
}) {
  return <button className={`button button--primary ${className}`} type={type} onClick={onClick} disabled={disabled}>{children}</button>
}

function SecondaryButton({
  children,
  onClick,
  disabled,
  type = 'button',
}: {
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  type?: 'button' | 'submit'
}) {
  return <button className="button button--secondary" type={type} onClick={onClick} disabled={disabled}>{children}</button>
}

function DemoNotice({ children }: { children: ReactNode }) {
  return <div className="demo-notice" role="note"><span aria-hidden="true">!</span><p>{children}</p></div>
}

function ErrorPanel({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="error-panel" role="alert">
      <span className="error-panel__icon" aria-hidden="true">!</span>
      <div><h2>We couldn’t complete that request</h2><p>{message}</p></div>
      <SecondaryButton onClick={onRetry}>Retry</SecondaryButton>
    </div>
  )
}

function LoadingRows({ count = 3 }: { count?: number }) {
  return (
    <div className="skeleton-list" aria-label="Loading activity">
      {Array.from({ length: count }, (_, index) => <div className="skeleton-row" key={index} />)}
    </div>
  )
}

function EmptyState({
  title,
  children,
  action,
}: {
  title: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <span className="empty-state__icon" aria-hidden="true"><Icon name="activity" /></span>
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  )
}

function transactionCopy(transaction: Transaction, email: string): { title: string; signedPaise: number } {
  const sender = transaction.senderEmail || transaction.sender?.email
  const recipient = transaction.recipientEmail || transaction.recipient?.email
  const direction = transaction.direction?.toLowerCase()
  if (transaction.type === 'demo_funding') {
    return { title: 'Demo funds added', signedPaise: Math.abs(transaction.amountPaise) }
  }
  const outgoing =
    direction === 'outgoing' ||
    (Boolean(sender) && sender?.toLowerCase() === email.toLowerCase()) ||
    (!sender && Boolean(recipient) && recipient?.toLowerCase() !== email.toLowerCase())
  if (outgoing) {
    return {
      title: `Transferred to ${recipient || transaction.counterpartyEmail || 'another demo account'}`,
      signedPaise: -Math.abs(transaction.amountPaise),
    }
  }
  return {
    title: `Received from ${sender || transaction.counterpartyEmail || 'another demo account'}`,
    signedPaise: Math.abs(transaction.amountPaise),
  }
}

function ActivityRow({ transaction, email }: { transaction: Transaction; email: string }) {
  const copy = transactionCopy(transaction, email)
  const dateValue = transaction.createdAt || transaction.created_at
  const date = dateValue
    ? new Intl.DateTimeFormat('en-IN', {
        day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
      }).format(new Date(dateValue))
    : 'Date unavailable'
  const isPositive = copy.signedPaise >= 0
  return (
    <li className="activity-row">
      <span className={`activity-row__icon ${isPositive ? 'is-positive' : 'is-negative'}`} aria-hidden="true">
        <Icon name={transaction.type === 'demo_funding' ? 'plus' : 'send'} />
      </span>
      <div className="activity-row__description">
        <strong>{copy.title}</strong>
        <span>{date}</span>
      </div>
      <div className="activity-row__amount">
        <strong>{isPositive ? '+' : '−'}{formatINR(Math.abs(copy.signedPaise))}</strong>
        <span>{transaction.status || 'Completed'}</span>
      </div>
    </li>
  )
}

function ActivityList({
  transactions,
  email,
  emptyTitle = 'No activity yet',
  emptyCopy = 'Add demo funds to create activity, then transfer them to another registered demo account.',
  children,
}: {
  transactions: Transaction[]
  email: string
  emptyTitle?: string
  emptyCopy?: string
  children?: ReactNode
}) {
  if (transactions.length === 0) {
    return <EmptyState title={emptyTitle}>{emptyCopy}</EmptyState>
  }
  return (
    <>
      <ul className="activity-list">
        {transactions.map((transaction, index) => (
          <ActivityRow
            transaction={transaction}
            email={email}
            key={transaction.id || `${transaction.type}-${transaction.createdAt || index}-${index}`}
          />
        ))}
      </ul>
      {children}
    </>
  )
}

function AuthCard({
  route,
  onNavigate,
  onSubmit,
  pending,
  serverError,
  announce,
}: {
  route: '/login' | '/register'
  onNavigate: (path: string) => void
  onSubmit: (email: string, password: string) => Promise<void>
  pending: boolean
  serverError: string
  announce: (message: string) => void
}) {
  const registering = route === '/register'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [emailTouched, setEmailTouched] = useState(false)
  const [passwordTouched, setPasswordTouched] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const currentEmailError = emailTouched || submitted ? emailError(email) : undefined
  const currentPasswordError =
    (passwordTouched || submitted) && registering && (password.length < 12 || password.length > 128)
      ? 'Password must be between 12 and 128 characters.'
      : undefined

  useEffect(() => {
    setEmail('')
    setPassword('')
    setEmailTouched(false)
    setPasswordTouched(false)
    setSubmitted(false)
  }, [route])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    const invalidEmail = emailError(email)
    const invalidPassword = password.length < 12 || password.length > 128
    if (invalidEmail) {
      emailRef.current?.focus()
      return
    }
    if (registering && invalidPassword) {
      passwordRef.current?.focus()
      return
    }
    announce(registering ? 'Creating your demo account…' : 'Signing in…')
    await onSubmit(email.trim(), password)
  }

  return (
    <div className="auth-page">
      <div className="auth-brand-block">
        <span className="auth-brand-mark"><Icon name="bank" /></span>
        <span className="auth-brand-title">Demo Bank</span>
      </div>
      <div className="auth-switch" aria-label="Account options">
        <AppLink href="/login" onNavigate={onNavigate} className={!registering ? 'is-current' : ''}>Sign in</AppLink>
        <AppLink href="/register" onNavigate={onNavigate} className={registering ? 'is-current' : ''}>Create account</AppLink>
      </div>
      <section className="auth-card" aria-labelledby="auth-heading">
        <h1 id="auth-heading" tabIndex={-1}>{registering ? 'Create your demo account' : 'Welcome back'}</h1>
        <p className="auth-intro">
          {registering ? 'Start with an account for demo data only.' : 'Sign in to view your simulated account.'}
        </p>
        <form onSubmit={submit} aria-busy={pending} noValidate>
          <TextField
            id="email"
            label="Email address"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(value) => setEmail(value)}
            onBlur={() => { setEmail((value) => value.trim()); setEmailTouched(true) }}
            error={currentEmailError}
            inputRef={emailRef}
            autoFocus={false}
          />
          <TextField
            id="password"
            label="Password"
            type="password"
            autoComplete={registering ? 'new-password' : 'current-password'}
            value={password}
            onChange={setPassword}
            onBlur={() => setPasswordTouched(true)}
            error={currentPasswordError}
            hint={registering ? 'Use 12–128 characters.' : undefined}
            inputRef={passwordRef}
          />
          {serverError && <p className="form-error" role="alert">{serverError}</p>}
          {registering && (
            <p className="auth-helper">This account stores demo data only. Do not reuse a real banking password.</p>
          )}
          <PrimaryButton disabled={pending}>
            {pending ? (registering ? 'Creating account…' : 'Signing in…') : (registering ? 'Create account' : 'Sign in')}
          </PrimaryButton>
        </form>
        <p className="auth-switch-copy">
          {registering ? 'Already have a demo account?' : 'New to the demo?'}{' '}
          <AppLink href={registering ? '/login' : '/register'} onNavigate={onNavigate}>
            {registering ? 'Sign in' : 'Create account'}
          </AppLink>
        </p>
      </section>
    </div>
  )
}

function BalanceCard({ balance, email, onNavigate }: { balance: number; email: string; onNavigate: (path: string) => void }) {
  return (
    <section className="balance-card" aria-labelledby="balance-heading">
      <div className="balance-card__topline">
        <p>Simulated account balance</p>
        <span className="balance-card__symbol" aria-hidden="true"><Icon name="bank" /></span>
      </div>
      <h2 id="balance-heading" className="balance-amount">{formatINR(balance)}</h2>
      <p className="balance-owner">{email}</p>
      <p className="balance-disclaimer">This balance is fictional and cannot be withdrawn or used outside this app.</p>
      <div className="balance-actions">
        <AppLink className="button button--light" href="/add-funds" onNavigate={onNavigate} aria-label="Open demo funds amount form">Add demo funds</AppLink>
        <AppLink
          className={`button button--outline-light ${balance <= 0 ? 'is-disabled' : ''}`}
          href="/transfer"
          onNavigate={(path) => { if (balance > 0) onNavigate(path) }}
          aria-label="Send demo funds to another user"
          aria-disabled={balance <= 0}
          tabIndex={balance <= 0 ? -1 : undefined}
        >
          Transfer demo funds
        </AppLink>
      </div>
      {balance <= 0 && <p className="balance-helper">Add demo funds before making a transfer.</p>}
    </section>
  )
}

function AuthenticatedPage({
  route,
  user,
  balance,
  transactions,
  dashboardLoading,
  activityLoading,
  requestError,
  onRetry,
  onNavigate,
  onAddFunds,
  onTransfer,
  onLoadMore,
  loadMorePending,
  hasMore,
  nextCursor,
  onStatus,
}: {
  route: Exclude<Route, '/login' | '/register'>
  user: User
  balance: number | null
  transactions: Transaction[]
  dashboardLoading: boolean
  activityLoading: boolean
  requestError: string
  onRetry: () => void
  onNavigate: (path: string) => void
  onAddFunds: (amount: string) => Promise<void>
  onTransfer: (email: string, amount: string, idempotencyKey: string) => Promise<void>
  onLoadMore: () => void
  loadMorePending: boolean
  hasMore: boolean
  nextCursor?: string | null
  onStatus: (message: string) => void
}) {
  if (route === '/add-funds') {
    return <AddFundsPage balance={balance ?? 0} pending={dashboardLoading} onSubmit={onAddFunds} />
  }
  if (route === '/transfer') {
    return (
      <TransferPage
        balance={balance ?? 0}
        email={user.email}
        onSubmit={onTransfer}
        onStatus={onStatus}
        onNavigate={onNavigate}
      />
    )
  }
  if (route === '/activity') {
    return (
      <section className="page-section">
        <div className="page-heading-row">
          <div><p className="eyebrow">Your account</p><h1 tabIndex={-1}>Activity</h1></div>
          <AppLink className="button button--secondary" href="/add-funds" onNavigate={onNavigate}>Add demo funds</AppLink>
        </div>
        <section className="surface activity-page-card" aria-labelledby="all-activity-heading">
          <div className="section-title-row">
            <h2 id="all-activity-heading">All activity</h2>
            <span className="activity-count">{transactions.length} {transactions.length === 1 ? 'item' : 'items'}</span>
          </div>
          {requestError ? (
            <ErrorPanel message="We couldn't load your activity. Try again." onRetry={onRetry} />
          ) : activityLoading ? (
            <LoadingRows count={6} />
          ) : (
            <ActivityList
              transactions={transactions}
              email={user.email}
              emptyTitle="No demo transactions yet"
              emptyCopy="Add demo funds or receive a transfer to get started."
            >
              {(hasMore || nextCursor) && (
                <div className="load-more-row">
                  <SecondaryButton onClick={onLoadMore} disabled={loadMorePending}>
                    {loadMorePending ? 'Loading more activity…' : 'Load more'}
                  </SecondaryButton>
                </div>
              )}
            </ActivityList>
          )}
        </section>
      </section>
    )
  }

  return (
    <section className="page-section dashboard-page">
      <div className="page-heading-row dashboard-heading">
        <div><p className="eyebrow">Your account</p><h1 tabIndex={-1}>Dashboard</h1></div>
        <span className="secure-label"><span aria-hidden="true">●</span> Private demo account</span>
      </div>
      {requestError ? (
        <ErrorPanel message={requestError} onRetry={onRetry} />
      ) : dashboardLoading || balance === null ? (
        <div className="dashboard-skeleton">
          <div className="skeleton-card" />
          <div className="skeleton-card skeleton-card--small" />
          <LoadingRows count={3} />
        </div>
      ) : (
        <>
          <div className="dashboard-grid">
            <BalanceCard balance={balance} email={user.email} onNavigate={onNavigate} />
            <section className="surface quick-actions" aria-labelledby="quick-actions-heading">
              <p className="eyebrow">Make a move</p>
              <h2 id="quick-actions-heading">Quick actions</h2>
              <AppLink className="quick-action" href="/add-funds" onNavigate={onNavigate} aria-label="Open amount entry">
                <span className="quick-action__icon"><Icon name="plus" /></span>
                <span><strong>Add demo funds</strong><small>Increase your simulated balance</small></span>
                <Icon name="arrow" />
              </AppLink>
              <AppLink
                className={`quick-action ${balance === 0 ? 'quick-action--disabled' : ''}`}
                href="/transfer"
                onNavigate={(path) => { if (balance > 0) onNavigate(path) }}
                aria-label="Start sending demo funds"
                aria-disabled={balance === 0}
                tabIndex={balance === 0 ? -1 : undefined}
              >
                <span className="quick-action__icon"><Icon name="send" /></span>
                <span><strong>Transfer demo funds</strong><small>{balance === 0 ? 'Add demo funds before transferring' : 'Send to another demo account'}</small></span>
                <Icon name="arrow" />
              </AppLink>
            </section>
          </div>
          <section className="surface recent-activity" aria-labelledby="recent-activity-heading">
            <div className="section-title-row">
              <div><p className="eyebrow">Your account</p><h2 id="recent-activity-heading">Recent activity</h2></div>
              <AppLink href="/activity" onNavigate={onNavigate} className="text-link">View all activity <span aria-hidden="true">→</span></AppLink>
            </div>
            {transactions.length === 0 && balance === 0 ? (
              <EmptyState title="No activity yet" action={
                <AppLink className="button button--primary" href="/add-funds" onNavigate={onNavigate}>Add demo funds</AppLink>
              }>
                Add demo funds to create activity, then transfer them to another registered demo account.
              </EmptyState>
            ) : transactions.length === 0 ? (
              <p className="empty-activity-note">Your account has no demo transactions yet.</p>
            ) : (
              <ActivityList transactions={transactions.slice(0, 5)} email={user.email} />
            )}
          </section>
        </>
      )}
    </section>
  )
}

function AddFundsPage({
  balance,
  pending,
  onSubmit,
}: {
  balance: number
  pending: boolean
  onSubmit: (amount: string) => Promise<void>
}) {
  const [amount, setAmount] = useState('')
  const [touched, setTouched] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const amountRef = useRef<HTMLInputElement>(null)
  const busy = pending || submitting
  const validation = touched || submitted ? amountError(amount) : undefined
  const amountPaise = parseAmountPaise(amount)
  const preview = amountPaise !== null && amountPaise <= MAX_AMOUNT_PAISE
    ? BigInt(balance) + BigInt(amountPaise)
    : balance

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    setFormError('')
    const error = amountError(amount)
    if (error) {
      amountRef.current?.focus()
      return
    }
    if (busy || submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    try {
      await onSubmit(amount)
    } catch (error) {
      setFormError(apiMessage(error))
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <section className="page-section">
      <div className="page-heading-row">
        <div><p className="eyebrow">Balance tools</p><h1 tabIndex={-1}>Add demo funds</h1></div>
      </div>
      <div className="form-layout">
        <section className="surface form-card" aria-labelledby="funding-form-heading">
          <h2 id="funding-form-heading">Add to your simulated balance</h2>
          <p className="form-intro">Choose an amount to add fictional funds to your demo account.</p>
          <form onSubmit={submit} aria-busy={busy}>
            <AmountField
              value={amount}
              onChange={(value) => { setAmount(value); setFormError('') }}
              onBlur={() => setTouched(true)}
              error={validation}
              hint="Enter an amount up to ₹100,000.00. Maximum two decimal places."
              disabled={busy}
              inputRef={amountRef}
            />
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <DemoNotice>
              This action adds fictional funds to your app balance only. It does not move real money, use a bank or payment method, or make a deposit.
            </DemoNotice>
            <PrimaryButton disabled={busy}>
              {busy ? 'Adding demo funds…' : 'Add demo funds'}
            </PrimaryButton>
          </form>
        </section>
        <aside className="surface preview-card">
          <p className="eyebrow">Demo balance preview</p>
          <p className="preview-balance">{formatINR(preview)}</p>
          <p className="field-hint">Preview only. Your actual balance changes only after the demo service confirms this action.</p>
          <div className="preview-divider" />
          <p className="preview-row"><span>Current demo balance</span><strong>{formatINR(balance)}</strong></p>
          <p className="preview-row"><span>Amount to add</span><strong>{amountPaise ? `+${formatINR(amountPaise)}` : formatINR(0)}</strong></p>
          <span className="preview-chip">No payment method required</span>
        </aside>
      </div>
    </section>
  )
}

function TransferPage({
  balance,
  email,
  onSubmit,
  onStatus,
  onNavigate,
}: {
  balance: number
  email: string
  onSubmit: (email: string, amount: string, idempotencyKey: string) => Promise<void>
  onStatus: (message: string) => void
  onNavigate: (path: string) => void
}) {
  const [recipient, setRecipient] = useState('')
  const [amount, setAmount] = useState('')
  const [recipientTouched, setRecipientTouched] = useState(false)
  const [amountTouched, setAmountTouched] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [step, setStep] = useState<'form' | 'review' | 'success'>('form')
  const [formError, setFormError] = useState('')
  const [pending, setPending] = useState(false)
  const pendingRef = useRef(false)
  const [success, setSuccess] = useState<{ recipient: string; amountPaise: number } | null>(null)
  const idempotencyKey = useRef<string | null>(null)
  const recipientRef = useRef<HTMLInputElement>(null)
  const amountRef = useRef<HTMLInputElement>(null)
  const normalizedRecipient = recipient.trim().toLowerCase()
  const recipientValidation = (recipientTouched || submitted) && !normalizedRecipient
    ? "Enter the recipient's email address."
    : (recipientTouched || submitted) && emailError(recipient)
      ? 'Enter a valid recipient email address.'
      : undefined
  const amountValidation = amountTouched || submitted ? amountError(amount) : undefined
  const amountPaise = parseAmountPaise(amount)

  function reviewTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    setFormError('')
    if (!normalizedRecipient) {
      recipientRef.current?.focus()
      return
    }
    if (emailError(recipient)) {
      recipientRef.current?.focus()
      return
    }
    if (amountError(amount)) {
      amountRef.current?.focus()
      return
    }
    if (normalizedRecipient === email.toLowerCase()) {
      setFormError('You cannot transfer demo funds to your own account.')
      recipientRef.current?.focus()
      return
    }
    if (amountPaise === null) return
    if (amountPaise > balance) {
      setFormError('This transfer exceeds your available demo balance.')
      amountRef.current?.focus()
      return
    }
    idempotencyKey.current = null
    setStep('review')
    onStatus('Review transfer. No demo funds have moved yet.')
  }

  async function confirmTransfer() {
    if (pending || pendingRef.current || amountPaise === null) return
    pendingRef.current = true
    setPending(true)
    setFormError('')
    onStatus('Processing demo transfer…')
    const key = idempotencyKey.current || (typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`)
    idempotencyKey.current = key
    try {
      await onSubmit(normalizedRecipient, amount, key)
      setSuccess({ recipient: normalizedRecipient, amountPaise })
      setStep('success')
    } catch (error) {
      setStep('review')
      setFormError(`Transfer not completed. ${apiMessage(error)}`)
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  function editDetails() {
    setStep('form')
    setFormError('')
    onStatus('Transfer details are ready to edit.')
  }

  if (step === 'success' && success) {
    return (
      <section className="page-section">
        <div className="success-card" aria-labelledby="transfer-success-heading">
          <span className="success-icon" aria-hidden="true">✓</span>
          <p className="eyebrow">Simulated transfer</p>
          <h1 id="transfer-success-heading" tabIndex={-1}>Demo transfer complete</h1>
          <p>{formatINR(success.amountPaise)} sent to <strong>{success.recipient}</strong>.</p>
          <DemoNotice>This was a fictional transfer between app accounts. No real money moved.</DemoNotice>
          <div className="success-actions">
            <AppLink className="button button--primary" href="/activity" onNavigate={onNavigate}>View activity</AppLink>
            <AppLink className="button button--secondary" href="/" onNavigate={onNavigate}>Back to dashboard</AppLink>
          </div>
        </div>
      </section>
    )
  }

  if (step === 'review' && amountPaise !== null) {
    return (
      <section className="page-section">
        <div className="page-heading-row">
          <div><p className="eyebrow">Transfer details</p><h1 tabIndex={-1}>Review transfer</h1></div>
        </div>
        <section className="surface review-card" aria-labelledby="review-heading">
          <h2 id="review-heading">Check these details</h2>
          <dl className="review-details">
            <div><dt>From</dt><dd>{email}</dd></div>
            <div><dt>To</dt><dd>{normalizedRecipient}</dd></div>
            <div className="review-details__amount"><dt>Amount</dt><dd>{formatINR(amountPaise)}</dd></div>
            <div><dt>New simulated balance (preview)</dt><dd>{formatINR(BigInt(balance) - BigInt(amountPaise))}</dd></div>
          </dl>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <DemoNotice>This is a fictional transfer between app accounts. No real money will move.</DemoNotice>
          <div className="review-actions">
            <PrimaryButton type="button" disabled={pending} className="confirm-transfer" onClick={confirmTransfer}>
              {pending ? 'Processing demo transfer…' : 'Confirm demo transfer'}
            </PrimaryButton>
            <SecondaryButton onClick={editDetails} disabled={pending}>Edit details</SecondaryButton>
          </div>
        </section>
      </section>
    )
  }

  return (
    <section className="page-section">
      <div className="page-heading-row">
        <div><p className="eyebrow">Balance tools</p><h1 tabIndex={-1}>Transfer demo funds</h1></div>
      </div>
      <div className="form-layout">
        <section className="surface form-card" aria-labelledby="transfer-form-heading">
          <h2 id="transfer-form-heading">Choose who to send to</h2>
          <p className="form-intro">Send fictional funds to another registered demo account.</p>
          <form onSubmit={reviewTransfer} noValidate>
            <RecipientEmailField
              value={recipient}
              onChange={(value) => { setRecipient(value); setFormError('') }}
              onBlur={() => { setRecipient((value) => value.trim()); setRecipientTouched(true) }}
              error={recipientValidation}
              currentEmail={email}
              inputRef={recipientRef}
            />
            <AmountField
              value={amount}
              onChange={(value) => { setAmount(value); setFormError('') }}
              onBlur={() => setAmountTouched(true)}
              error={amountValidation}
              hint={`Available demo balance: ${formatINR(balance)}. Maximum ₹100,000.00 per transfer.`}
              inputRef={amountRef}
            />
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <DemoNotice>Only fictional funds are involved. No real money, bank, or payment method is used.</DemoNotice>
            <PrimaryButton>Review transfer</PrimaryButton>
          </form>
        </section>
        <aside className="surface preview-card">
          <p className="eyebrow">Available demo balance</p>
          <p className="preview-balance">{formatINR(balance)}</p>
          <p className="field-hint">You can only send a transfer that fits your current simulated balance.</p>
          <div className="preview-divider" />
          <p className="preview-row"><span>Amount to send</span><strong>{amountPaise ? `−${formatINR(amountPaise)}` : formatINR(0)}</strong></p>
          <p className="preview-row"><span>New balance preview</span><strong>{amountPaise && amountPaise <= balance ? formatINR(BigInt(balance) - BigInt(amountPaise)) : formatINR(balance)}</strong></p>
          <span className="preview-chip">No real money will move</span>
        </aside>
      </div>
    </section>
  )
}

function App() {
  const [route, setRoute] = useState<Route>(() => normalizeRoute(window.location.pathname))
  const [user, setUser] = useState<User | null>(null)
  const [csrfToken, setCsrfToken] = useState('')
  const [balance, setBalance] = useState<number | null>(null)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [sessionLoading, setSessionLoading] = useState(true)
  const [dashboardLoading, setDashboardLoading] = useState(false)
  const [activityLoading, setActivityLoading] = useState(false)
  const [loadMorePending, setLoadMorePending] = useState(false)
  const [authPending, setAuthPending] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [authError, setAuthError] = useState('')
  const [requestError, setRequestError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const intendedRoute = useRef<string>('/')
  const currentRoute = useRef(route)
  const previousRoute = useRef(route)

  currentRoute.current = route

  const navigate = useCallback((path: string) => {
    const destination = normalizeRoute(path)
    if (window.location.pathname !== destination) window.history.pushState({}, '', destination)
    setRoute(destination)
    setAuthError('')
    setRequestError('')
    setStatusMessage('')
    if (destination === '/transfer') setStatusMessage('Transfer demo funds.')
  }, [])

  useEffect(() => {
    const handlePopState = () => {
      setRoute(normalizeRoute(window.location.pathname))
      setAuthError('')
      setRequestError('')
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (previousRoute.current === route) return
    previousRoute.current = route
    const heading = document.querySelector<HTMLElement>('#main-content h1')
    if (heading) heading.focus()
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [route])

  const handleExpiredSession = useCallback(() => {
    setUser(null)
    setCsrfToken('')
    setBalance(null)
    setTransactions([])
    intendedRoute.current = currentRoute.current
    const target = '/login'
    window.history.replaceState({}, '', target)
    setRoute(target)
    setStatusMessage('Your session ended. Sign in again.')
  }, [])

  const loadAccountData = useCallback(async (loading = true) => {
    if (loading) {
      setDashboardLoading(true)
      setActivityLoading(true)
    }
    setRequestError('')
    try {
      const [account, page] = await Promise.all([
        requestApi<Account>('/account'),
        requestApi<TransactionPage>('/transactions?limit=20'),
      ])
      setBalance(getBalance(account))
      setTransactions(Array.isArray(page.items) ? page.items : [])
      setNextCursor(page.nextCursor || null)
      setHasMore(Boolean(page.hasMore || page.nextCursor))
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        handleExpiredSession()
      } else {
        setRequestError(error instanceof Error ? error.message : 'Something went wrong. Please try again.')
      }
    } finally {
      if (loading) {
        setDashboardLoading(false)
        setActivityLoading(false)
      }
    }
  }, [handleExpiredSession])

  const loadInitialSession = useCallback(async () => {
    setSessionLoading(true)
    try {
      const profile = await requestApi<User>('/auth/me')
      setUser(profile)
      const csrf = await requestApi<{ csrfToken: string }>('/auth/csrf')
      setCsrfToken(csrf.csrfToken)
      await loadAccountData()
      if (isAuthRoute(currentRoute.current)) navigate('/')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUser(null)
        if (!isAuthRoute(currentRoute.current)) {
          intendedRoute.current = currentRoute.current
          navigate('/login')
        }
      } else if (error instanceof Error) {
        setRequestError(error.message)
      }
    } finally {
      setSessionLoading(false)
    }
  }, [loadAccountData, navigate])

  useEffect(() => {
    void loadInitialSession()
  }, [loadInitialSession])

  useEffect(() => {
    if (!sessionLoading && user && isAuthRoute(route)) navigate('/')
  }, [route, sessionLoading, user, navigate])

  async function submitAuth(email: string, password: string) {
    setAuthPending(true)
    setAuthError('')
    try {
      const registering = route === '/register'
      const result = await requestApi<{ user: User; account?: Account }>(
        `/auth/${registering ? 'register' : 'login'}`,
        { method: 'POST', body: { email: email.toLowerCase(), password } },
      )
      setUser(result.user)
      if (result.account) setBalance(getBalance(result.account))
      const csrf = await requestApi<{ csrfToken: string }>('/auth/csrf')
      setCsrfToken(csrf.csrfToken)
      await loadAccountData()
      const destination = normalizeRoute(intendedRoute.current)
      intendedRoute.current = '/'
      navigate(destination)
      setStatusMessage(registering ? 'Account created and signed in.' : 'Signed in successfully.')
    } catch (error) {
      setAuthError(apiMessage(error))
    } finally {
      setAuthPending(false)
    }
  }

  async function signOut() {
    if (signingOut) return
    setSigningOut(true)
    try {
      let token = csrfToken
      if (!token) {
        const csrf = await requestApi<{ csrfToken: string }>('/auth/csrf')
        token = csrf.csrfToken
      }
      await requestApi<void>('/auth/logout', { method: 'POST', body: {}, csrfToken: token })
      setUser(null)
      setCsrfToken('')
      setBalance(null)
      setTransactions([])
      intendedRoute.current = '/'
      navigate('/login')
      setStatusMessage('Signed out successfully.')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) handleExpiredSession()
      else setRequestError(apiMessage(error))
    } finally {
      setSigningOut(false)
    }
  }

  async function addFunds(rawAmount: string) {
    const amountPaise = parseAmountPaise(rawAmount)
    if (amountPaise === null) throw new Error('Enter a positive amount with no more than two decimal places.')
    if (!csrfToken) throw new Error('Your session ended. Sign in again.')
    setDashboardLoading(true)
    setRequestError('')
    try {
      const result = await requestApi<{ account: Account; transaction: Transaction }>('/funds', {
        method: 'POST',
        body: { amountPaise },
        csrfToken,
      })
      setBalance(getBalance(result.account))
      await loadAccountData(false)
      navigate('/')
      setStatusMessage(`Demo funds added. ${formatINR(amountPaise)} was added to your simulated balance.`)
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        handleExpiredSession()
      }
      throw error
    } finally {
      setDashboardLoading(false)
    }
  }

  async function transferFunds(recipientEmail: string, rawAmount: string, key: string) {
    const amountPaise = parseAmountPaise(rawAmount)
    if (amountPaise === null) throw new Error('Enter a positive amount with no more than two decimal places.')
    if (!csrfToken) {
      handleExpiredSession()
      throw new Error('Your session ended. Sign in again.')
    }
    let result: { senderBalancePaise: number }
    try {
      result = await requestApi<{ senderBalancePaise: number }>('/transfers', {
        method: 'POST',
        body: { recipientEmail, amountPaise },
        csrfToken,
        idempotencyKey: key,
      })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) handleExpiredSession()
      throw error
    }
    if (Number.isSafeInteger(result.senderBalancePaise)) setBalance(result.senderBalancePaise)
    await loadAccountData(false)
    setStatusMessage(`Demo transfer complete. ${formatINR(amountPaise)} was sent to ${recipientEmail}.`)
  }

  const loadMore = async () => {
    if (!nextCursor || loadMorePending) return
    setLoadMorePending(true)
    try {
      const page = await requestApi<TransactionPage>(`/transactions?limit=20&cursor=${encodeURIComponent(nextCursor)}`)
      setTransactions((current) => [...current, ...(page.items || [])])
      setNextCursor(page.nextCursor || null)
      setHasMore(Boolean(page.hasMore || page.nextCursor))
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) handleExpiredSession()
      else setRequestError(error instanceof Error ? error.message : 'We couldn’t load your activity. Try again.')
    } finally {
      setLoadMorePending(false)
    }
  }

  const retry = () => {
    if (user && csrfToken) void loadAccountData()
    else void loadInitialSession()
  }

  const authenticated = Boolean(user)
  const showingAuth = !authenticated || isAuthRoute(route)
  const protectedRoute = (isAuthRoute(route) ? '/' : route) as Exclude<Route, '/login' | '/register'>

  return (
    <div className={`app-root ${showingAuth ? 'app-root--auth' : ''}`}>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <AppHeader user={authenticated ? user : null} onSignOut={signOut} signingOut={signingOut} onNavigate={navigate} />
      <DemoBanner />
      <div className="app-frame">
        {authenticated && <DesktopSidebar route={protectedRoute} onNavigate={navigate} />}
        <main id="main-content" className={authenticated ? 'main-content' : 'auth-main'}>
          {statusMessage && <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">{statusMessage}</div>}
          {!authenticated ? (
            sessionLoading && !isAuthRoute(route) ? (
              <div className="auth-loading" aria-label="Checking your demo session"><span className="spinner" /> Loading…</div>
            ) : (
              <AuthCard
                route={isAuthRoute(route) ? route : '/login'}
                onNavigate={navigate}
                onSubmit={submitAuth}
                pending={authPending}
                serverError={authError || requestError}
                announce={setStatusMessage}
              />
            )
          ) : user ? (
            <AuthenticatedPage
              route={protectedRoute}
              user={user}
              balance={balance}
              transactions={transactions}
              dashboardLoading={dashboardLoading || sessionLoading}
              activityLoading={activityLoading}
              requestError={requestError}
              onRetry={retry}
              onNavigate={navigate}
              onAddFunds={addFunds}
              onTransfer={(recipient, amount, key) => transferFunds(recipient, amount, key)}
              onLoadMore={() => { void loadMore() }}
              loadMorePending={loadMorePending}
              hasMore={hasMore}
              nextCursor={nextCursor}
              onStatus={setStatusMessage}
            />
          ) : null}
        </main>
      </div>
      {authenticated && <MobileBottomNav route={protectedRoute} onNavigate={navigate} />}
    </div>
  )
}

export default App
