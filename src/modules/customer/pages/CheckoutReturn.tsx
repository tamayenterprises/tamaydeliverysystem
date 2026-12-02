import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useSubmit } from '@formspree/react'
import { deliveryNotice, FORMSPREE_FORM_ID } from '../services/deliveryNotice'
import type { DeliveryNotice } from '../services/deliveryNotice'
import { formatQuoteDollars } from '../services/quote'
import { quoteFromCheckoutDraft } from '../services/receipt'
import { loadCheckoutDraft } from '../types/checkout'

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
  const [noticeError, setNoticeError] = useState<string | null>(null)
  const submitNotice = useSubmit<DeliveryNotice>(FORMSPREE_FORM_ID)
  const submitNoticeRef = useRef(submitNotice)
  const sendingNotice = useRef(false)

  useEffect(() => {
    submitNoticeRef.current = submitNotice
  }, [submitNotice])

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

  useEffect(() => {
    if (!paid || !sessionId || sendingNotice.current) return
    const sentKey = `tamay-notice-sent:${sessionId}`
    if (sessionStorage.getItem(sentKey)) return
    const draft = loadCheckoutDraft()
    if (!draft) return
    sendingNotice.current = true
    const quote = quoteFromCheckoutDraft(draft)
    void submitNoticeRef.current(deliveryNotice({
      pickupAddress: draft.pickupAddress,
      pickupContactName: draft.pickupContactName,
      pickupContactEmail: draft.pickupContactEmail,
      pickupContactPhone: draft.pickupContactPhone,
      destinationAddress: draft.destinationAddress,
      recipientName: draft.recipientName,
      recipientPhone: draft.recipientPhone,
      category: draft.category,
      description: draft.description,
      lengthInches: draft.lengthInches,
      widthInches: draft.widthInches,
      heightInches: draft.heightInches,
      weightPounds: draft.weightPounds,
      specialHandling: draft.specialHandling,
      miles: quote.miles,
      cargoClass: quote.cargoClass,
      totalCents: typeof payment?.amountTotal === 'number' ? payment.amountTotal : quote.totalCents,
      distanceEstimated: draft.distanceEstimated,
    })).then((result) => {
      if (result.kind === 'error') {
        sendingNotice.current = false
        const message = result.getFormErrors().map((error) => error.message).filter(Boolean).join(' ')
        setNoticeError(message || 'Payment was received, but the request could not be emailed.')
        return
      }
      sessionStorage.setItem(sentKey, '1')
    }).catch(() => {
      sendingNotice.current = false
      setNoticeError('Payment was received, but the request could not be emailed.')
    })
  }, [paid, payment?.amountTotal, sessionId])
  const amount = typeof payment?.amountTotal === 'number' ? formatQuoteDollars(payment.amountTotal) : null
  const detailsMissing = paid && sessionId ? !loadCheckoutDraft() : false

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#35558f]">Checkout</p>
        <h1 className="mt-2 font-[Georgia] text-3xl text-[#102342]">
          {paid ? 'Payment received' : 'Checking your payment'}
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {paid
            ? `${amount ?? 'Your card'} was accepted. Tamay receives the delivery details by email.`
            : payment?.error
              ? payment.error
              : 'Stripe is confirming the card.'}
        </p>
        {detailsMissing && (
          <p role="alert" className="mt-3 text-sm font-medium leading-6 text-rose-700">
            Payment was received, but the delivery details were no longer in this browser.
          </p>
        )}
        {noticeError && (
          <p role="alert" className="mt-3 text-sm font-medium leading-6 text-rose-700">{noticeError}</p>
        )}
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
