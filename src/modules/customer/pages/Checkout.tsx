import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from '@stripe/react-stripe-js'
import { loadStripe } from '@stripe/stripe-js'
import { formatQuoteDollars } from '../services/quote'
import { quoteFromCheckoutDraft } from '../services/receipt'
import { loadCheckoutDraft } from '../types/checkout'

const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY?.trim()
const stripePromise = publishableKey ? loadStripe(publishableKey) : null

export function Checkout() {
  const [draft] = useState(loadCheckoutDraft)
  const [error, setError] = useState<string | null>(null)

  const fetchClientSecret = useCallback(async () => {
    if (!draft) throw new Error('Start from the delivery request.')
    const response = await fetch('/api/checkout-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(draft),
    })
    let body: { clientSecret?: string; error?: string } = {}
    try {
      body = await response.json() as { clientSecret?: string; error?: string }
    } catch {
      body = {}
    }
    if (!response.ok || !body.clientSecret) {
      const message = body.error || 'Checkout could not be started.'
      setError(message)
      throw new Error(message)
    }
    return body.clientSecret
  }, [draft])

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-9">
      <div className="mb-5">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.17em] text-[#8c7117] sm:text-xs">
          Checkout
        </p>
        <h1 className="mt-1.5 font-[Georgia] text-[27px] leading-tight text-[#102342] sm:text-3xl">
          Pay for your delivery
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Enter your name, phone, billing address, and card. Tamay never stores the card number.
        </p>
      </div>

      {!draft ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm leading-6 text-slate-600">
            Review the delivery receipt before entering payment details.
          </p>
          <Link
            to="/request"
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-md bg-[#102342] px-5 text-sm font-bold text-white"
          >
            Back to delivery request
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <section className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#35558f]">Amount due</p>
              <p className="mt-1 font-[Georgia] text-4xl text-[#102342]">
                {formatQuoteDollars(quoteFromCheckoutDraft(draft).totalCents)}
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {draft.pickupAddress}
                <span className="mx-2 text-slate-400">to</span>
                {draft.destinationAddress}
              </p>
            </div>
            <Link to="/request/review" className="text-sm font-bold text-[#35558f] underline-offset-2 hover:underline">
              View receipt
            </Link>
          </section>

          {!stripePromise ? (
            <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
              Card payment needs a Stripe publishable key before this form can load.
            </p>
          ) : error ? (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm leading-6 text-rose-800">
              {error}
            </p>
          ) : (
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <EmbeddedCheckoutProvider stripe={stripePromise} options={{ fetchClientSecret }}>
                <EmbeddedCheckout />
              </EmbeddedCheckoutProvider>
            </section>
          )}
        </div>
      )}
    </main>
  )
}
