import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { formatQuoteDollars } from '../services/quote'

type PaymentStatus = {
  status?: string
  paymentStatus?: string
  amountTotal?: number | null
  error?: string
}

export function CheckoutReturn() {
  const [params] = useSearchParams()
  const sessionId = params.get('session_id')
  const [payment, setPayment] = useState<PaymentStatus | null>(null)

  useEffect(() => {
    if (!sessionId) return
    let active = true
    fetch(`/api/checkout-session?session_id=${encodeURIComponent(sessionId)}`)
      .then(async (response) => {
        const body = await response.json() as PaymentStatus
        if (!active) return
        setPayment(response.ok ? body : { error: body.error || 'Payment status is unavailable.' })
      })
      .catch(() => {
        if (active) setPayment({ error: 'Payment status is unavailable.' })
      })
    return () => {
      active = false
    }
  }, [sessionId])

  const paid = payment?.paymentStatus === 'paid'
  const amount = typeof payment?.amountTotal === 'number' ? formatQuoteDollars(payment.amountTotal) : null

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#35558f]">Checkout</p>
        <h1 className="mt-2 font-[Georgia] text-3xl text-[#102342]">
          {paid ? 'Payment received' : 'Checking your payment'}
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {paid
            ? `${amount ?? 'Your card'} was accepted for this delivery.`
            : payment?.error
              ? payment.error
              : 'Stripe is confirming the card. This page does not by itself complete the delivery.'}
        </p>
        <Link
          to="/request"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-md bg-[#102342] px-5 text-sm font-bold text-white"
        >
          Back to delivery request
        </Link>
      </div>
    </main>
  )
}
