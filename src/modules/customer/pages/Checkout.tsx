import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { loadStripe } from '@stripe/stripe-js'
import { CheckoutElementsProvider, PaymentElement, useCheckoutElements } from '@stripe/react-stripe-js/checkout'
import { formatQuoteDollars } from '../services/quote'
import { quoteFromCheckoutDraft } from '../services/receipt'
import { checkoutContactFromDraft, loadCheckoutDraft, type CheckoutDraft } from '../types/checkout'

const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY
const stripePromise = publishableKey ? loadStripe(publishableKey) : null

const fieldClass =
  'mt-1.5 min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#12233d] outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-[#35558f] focus:ring-2 focus:ring-[#35558f]/15'

const stripeAppearance = {
  theme: 'stripe' as const,
  variables: {
    colorPrimary: '#35558f',
    colorBackground: '#ffffff',
    colorText: '#12233d',
    colorDanger: '#be123c',
    fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
    borderRadius: '6px',
  },
}

function phoneForStripe(value: string): string {
  const trimmed = value.trim()
  if (trimmed.startsWith('+')) return trimmed
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length === 10) return `+1${digits}`
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`
  return trimmed
}

function validateContact(values: {
  name: string
  email: string
  phone: string
  line1: string
  city: string
  state: string
  postalCode: string
}): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!values.name.trim()) errors.name = 'Enter the name for this payment.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = 'Enter an email address.'
  const digits = values.phone.replace(/\D/g, '')
  if (digits.length < 10) errors.phone = 'Enter a phone number.'
  if (!values.line1.trim()) errors.line1 = 'Enter the billing street address.'
  if (!values.city.trim()) errors.city = 'Enter the billing city.'
  if (!/^[A-Za-z]{2}$/.test(values.state.trim())) errors.state = 'Enter the two-letter state.'
  if (!/^\d{5}(?:-\d{4})?$/.test(values.postalCode.trim())) errors.postalCode = 'Enter a ZIP code.'
  return errors
}

async function fetchClientSecret(draft: CheckoutDraft): Promise<string> {
  const response = await fetch('/api/checkout-session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(draft),
  })
  const body = await response.json() as { clientSecret?: string; error?: string }
  if (!response.ok || !body.clientSecret) {
    throw new Error(body.error || 'Checkout could not be started.')
  }
  return body.clientSecret
}

function SectionHeading({ id, number, title }: { id: string; number: string; title: string }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#102342] text-xs font-bold text-[#e2c76e]">
        {number}
      </span>
      <h2 id={id} className="font-[Georgia] text-xl text-[#102342] sm:text-[22px]">{title}</h2>
    </div>
  )
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs font-medium text-rose-700">
      {message}
    </p>
  )
}

function PaymentForm({
  amountLabel,
  contact,
}: {
  amountLabel: string
  contact: { name: string; email: string; phone: string }
}) {
  const navigate = useNavigate()
  const checkoutState = useCheckoutElements()
  const [name, setName] = useState(contact.name)
  const [email, setEmail] = useState(contact.email)
  const [phone, setPhone] = useState(contact.phone)
  const [line1, setLine1] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const ready = checkoutState.type === 'success'
  const stripeMessage = checkoutState.type === 'error' ? checkoutState.error.message : null

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (checkoutState.type !== 'success' || submitting) return
    const nextErrors = validateContact({ name, email, phone, line1, city, state, postalCode })
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const checkout = checkoutState.checkout
    setSubmitting(true)
    setFormError(null)
    try {
      const named = await checkout.updateIndividualName(name.trim())
      if (named.type !== 'success') {
        setFormError('Enter the name for this payment.')
        return
      }
      const result = await checkout.confirm({
        email: email.trim(),
        phoneNumber: phoneForStripe(phone),
        billingAddress: {
          name: name.trim(),
          address: {
            country: 'US',
            line1: line1.trim(),
            city: city.trim(),
            state: state.trim().toUpperCase(),
            postal_code: postalCode.trim(),
          },
        },
      })
      if (result.type === 'error') {
        setFormError(result.error.message)
        return
      }
      navigate(`/checkout/return?session_id=${encodeURIComponent(result.session.id)}`)
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Payment could not be submitted.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={(event) => void pay(event)} className="overflow-visible rounded-xl border border-slate-200 bg-white shadow-[0_8px_30px_rgba(16,35,66,0.07)]">
      <div className="space-y-5 p-4 sm:space-y-6 sm:p-6 md:p-7">
        <section aria-labelledby="checkout-contact-heading">
          <SectionHeading id="checkout-contact-heading" number="01" title="Contact" />
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700 sm:col-span-2 sm:text-sm">
              Name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                className={fieldClass}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'checkout-name-error' : undefined}
              />
              <FieldError id="checkout-name-error" message={errors.name} />
            </label>
            <label className="block text-xs font-semibold text-slate-700 sm:text-sm">
              Email
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                className={fieldClass}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'checkout-email-error' : undefined}
              />
              <FieldError id="checkout-email-error" message={errors.email} />
            </label>
            <label className="block text-xs font-semibold text-slate-700 sm:text-sm">
              Phone
              <input
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                autoComplete="tel"
                className={fieldClass}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'checkout-phone-error' : undefined}
              />
              <FieldError id="checkout-phone-error" message={errors.phone} />
            </label>
          </div>
        </section>

        <section aria-labelledby="checkout-billing-heading" className="border-t border-slate-200 pt-5 sm:pt-6">
          <SectionHeading id="checkout-billing-heading" number="02" title="Billing address" />
          <div className="grid gap-4 sm:grid-cols-6">
            <label className="block text-xs font-semibold text-slate-700 sm:col-span-6 sm:text-sm">
              Street address
              <input
                value={line1}
                onChange={(event) => setLine1(event.target.value)}
                autoComplete="billing address-line1"
                className={fieldClass}
                aria-invalid={Boolean(errors.line1)}
                aria-describedby={errors.line1 ? 'checkout-line1-error' : undefined}
              />
              <FieldError id="checkout-line1-error" message={errors.line1} />
            </label>
            <label className="block text-xs font-semibold text-slate-700 sm:col-span-3 sm:text-sm">
              City
              <input
                value={city}
                onChange={(event) => setCity(event.target.value)}
                autoComplete="billing address-level2"
                className={fieldClass}
                aria-invalid={Boolean(errors.city)}
                aria-describedby={errors.city ? 'checkout-city-error' : undefined}
              />
              <FieldError id="checkout-city-error" message={errors.city} />
            </label>
            <label className="block text-xs font-semibold text-slate-700 sm:col-span-1 sm:text-sm">
              State
              <input
                value={state}
                onChange={(event) => setState(event.target.value.toUpperCase())}
                autoComplete="billing address-level1"
                maxLength={2}
                className={fieldClass}
                aria-invalid={Boolean(errors.state)}
                aria-describedby={errors.state ? 'checkout-state-error' : undefined}
              />
              <FieldError id="checkout-state-error" message={errors.state} />
            </label>
            <label className="block text-xs font-semibold text-slate-700 sm:col-span-2 sm:text-sm">
              ZIP code
              <input
                value={postalCode}
                onChange={(event) => setPostalCode(event.target.value)}
                autoComplete="billing postal-code"
                inputMode="numeric"
                className={fieldClass}
                aria-invalid={Boolean(errors.postalCode)}
                aria-describedby={errors.postalCode ? 'checkout-postal-error' : undefined}
              />
              <FieldError id="checkout-postal-error" message={errors.postalCode} />
            </label>
          </div>
        </section>

        <section aria-labelledby="checkout-payment-heading" className="border-t border-slate-200 pt-5 sm:pt-6">
          <SectionHeading id="checkout-payment-heading" number="03" title="Payment" />
          <p className="mb-4 text-sm leading-6 text-slate-600">
            Card details are entered in Stripe’s secure field on this page.
          </p>
          {checkoutState.type === 'loading' && (
            <p role="status" className="mb-3 text-sm text-slate-600">Loading the card field…</p>
          )}
          <PaymentElement
            options={{
              layout: 'accordion',
              fields: { billingDetails: 'never' },
            }}
          />
        </section>
      </div>

      <div className="flex flex-col gap-3 border-t border-slate-200 bg-[#f8f5ee] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 md:px-7">
        <div>
          {(formError || stripeMessage) && (
            <p role="alert" className="mb-2 text-sm font-medium text-rose-700">
              {formError || stripeMessage}
            </p>
          )}
          <p className="text-sm text-slate-600">Amount due {amountLabel}</p>
        </div>
        <button
          type="submit"
          disabled={!ready || submitting}
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-[#c9a227] px-5 text-sm font-bold text-[#102342] shadow-sm transition hover:bg-[#dfbd4f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35558f] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? 'Processing payment…' : `Pay ${amountLabel}`}
        </button>
      </div>
    </form>
  )
}

export function Checkout() {
  const [draft] = useState(loadCheckoutDraft)

  const quote = draft ? quoteFromCheckoutDraft(draft) : null
  const clientSecret = useMemo(
    () => (draft ? fetchClientSecret(draft) : null),
    [draft],
  )

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-9">
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#35558f]">Checkout</p>
        <h1 className="mt-2 font-[Georgia] text-3xl text-[#102342] sm:text-4xl">Pay for this delivery</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
          Enter the contact, billing address, and card for the amount on the receipt.
        </p>
      </div>

      {!draft || !quote ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm leading-6 text-slate-600">
            Review the delivery receipt before payment.
          </p>
          <Link
            to="/request"
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-md bg-[#102342] px-5 text-sm font-bold text-white"
          >
            Start a delivery request
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#e7d7a1] bg-[#fbf8f1] px-4 py-4 sm:px-6">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#8a6d1f]">Amount due</p>
            <p className="mt-1 font-[Georgia] text-4xl text-[#102342]">{formatQuoteDollars(quote.totalCents)}</p>
            <Link to="/request/review" className="mt-2 inline-flex text-sm font-semibold text-[#35558f] underline-offset-2 hover:underline">
              View receipt
            </Link>
          </div>

          {!stripePromise || !clientSecret ? (
            <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              Card checkout is not configured for this site yet.
            </p>
          ) : (
            <CheckoutElementsProvider
              stripe={stripePromise}
              options={{
                clientSecret,
                elementsOptions: { appearance: stripeAppearance },
              }}
            >
              <PaymentForm
                amountLabel={formatQuoteDollars(quote.totalCents)}
                contact={checkoutContactFromDraft(draft)}
              />
            </CheckoutElementsProvider>
          )}
        </div>
      )}
    </main>
  )
}
