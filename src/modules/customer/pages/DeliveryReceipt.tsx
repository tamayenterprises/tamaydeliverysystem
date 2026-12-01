import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatQuoteDollars } from '../services/quote'
import {
  cargoLabel,
  categoryLabel,
  preferenceLabel,
  quoteFromCheckoutDraft,
  receiptCharges,
} from '../services/receipt'
import { loadCheckoutDraft } from '../types/checkout'

function formatDeliveryDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return value
  const [, year, month, day] = match
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${year}-${month}-${day}T00:00:00Z`))
}

function measurement(value: number, unit: string): string | null {
  return value > 0 ? `${value} ${unit}` : null
}

export function DeliveryReceipt() {
  const draft = loadCheckoutDraft()
  const quote = draft ? quoteFromCheckoutDraft(draft) : null
  const charges = draft && quote ? receiptCharges(quote, draft.preference, draft.specialHandling) : []
  const [preparedOn] = useState(() => new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date()))

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-9">
      <div className="mb-5">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.17em] text-[#8c7117] sm:text-xs">
          Delivery receipt
        </p>
        <h1 className="mt-1.5 font-[Georgia] text-[27px] leading-tight text-[#102342] sm:text-3xl">
          Review the amount due
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          This receipt uses the pickup, destination, schedule, and package details you entered.
          Checkout is the next step, where you add your name, phone, billing address, and card.
        </p>
      </div>

      {!draft || !quote ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm leading-6 text-slate-600">
            Enter the delivery details before reviewing the amount due.
          </p>
          <Link
            to="/request"
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-md bg-[#102342] px-5 text-sm font-bold text-white"
          >
            Back to delivery request
          </Link>
        </div>
      ) : (
        <article className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_8px_30px_rgba(16,35,66,0.07)]">
          <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-5 sm:px-7">
            <div>
              <p className="text-sm font-extrabold tracking-wide text-[#102342]">TAMAY DELIVERY</p>
              <p className="mt-1 text-xs text-slate-500">Prepared {preparedOn}</p>
            </div>
            <p className="text-right text-xs font-bold uppercase tracking-[0.14em] text-[#8c7117]">
              Amount due
              <span className="mt-1 block font-[Georgia] text-3xl font-normal normal-case tracking-normal text-[#102342]">
                {formatQuoteDollars(quote.totalCents)}
              </span>
            </p>
          </header>

          <div className="grid gap-5 border-b border-slate-200 px-5 py-5 sm:grid-cols-2 sm:px-7">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#35558f]">Pickup</p>
              <p className="mt-1 text-sm font-semibold leading-6 text-[#102342]">{draft.pickupAddress}</p>
              {draft.pickupContactName && (
                <p className="mt-1 text-sm text-slate-600">{draft.pickupContactName}</p>
              )}
              {draft.pickupContactPhone && (
                <p className="text-sm text-slate-600">{draft.pickupContactPhone}</p>
              )}
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#35558f]">Destination</p>
              <p className="mt-1 text-sm font-semibold leading-6 text-[#102342]">{draft.destinationAddress}</p>
              {draft.recipientName && (
                <p className="mt-1 text-sm text-slate-600">{draft.recipientName}</p>
              )}
              {draft.recipientPhone && (
                <p className="text-sm text-slate-600">{draft.recipientPhone}</p>
              )}
            </div>
          </div>

          <dl className="grid gap-4 border-b border-slate-200 px-5 py-5 text-sm sm:grid-cols-2 sm:px-7">
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">Package</dt>
              <dd className="mt-1 font-semibold text-[#102342]">{categoryLabel(draft.category)}</dd>
              {draft.description && <dd className="mt-1 text-slate-600">{draft.description}</dd>}
              <dd className="mt-1 text-slate-600">
                {[
                  measurement(draft.weightPounds, 'lb'),
                  draft.lengthInches > 0 && draft.widthInches > 0 && draft.heightInches > 0
                    ? `${draft.lengthInches} × ${draft.widthInches} × ${draft.heightInches} in`
                    : null,
                  cargoLabel(quote.cargoClass),
                ].filter(Boolean).join(' · ')}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">Schedule</dt>
              <dd className="mt-1 font-semibold text-[#102342]">{preferenceLabel(draft.preference)}</dd>
              {draft.scheduleDetail && (
                <dd className="mt-1 text-slate-600">{draft.scheduleDetail}</dd>
              )}
              {draft.deliveryDate && (
                <dd className="mt-1 text-slate-600">{formatDeliveryDate(draft.deliveryDate)}</dd>
              )}
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">Distance</dt>
              <dd className="mt-1 font-semibold text-[#102342]">{quote.miles.toFixed(1)} miles</dd>
              {draft.distanceEstimated && (
                <dd className="mt-1 text-xs leading-5 text-amber-800">
                  Driving directions were unavailable, so this distance is measured from the two locations.
                </dd>
              )}
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">Special handling</dt>
              <dd className="mt-1 text-[#102342]">
                {draft.specialHandling.trim() || 'None'}
              </dd>
            </div>
          </dl>

          <table className="w-full text-sm">
            <caption className="sr-only">How the amount due was calculated</caption>
            <tbody>
              {charges.map((charge) => (
                <tr key={charge.label} className="border-b border-slate-100">
                  <th scope="row" className="px-5 py-3 text-left font-semibold text-[#102342] sm:px-7">
                    {charge.label}
                    <span className="mt-0.5 block text-xs font-normal text-slate-500">{charge.detail}</span>
                  </th>
                  <td className="px-5 py-3 text-right font-semibold text-[#102342] sm:px-7">
                    {formatQuoteDollars(charge.cents)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#f2f5fa]">
                <th scope="row" className="px-5 py-4 text-left text-xs font-bold uppercase tracking-[0.14em] text-[#35558f] sm:px-7">
                  Amount due
                </th>
                <td className="px-5 py-4 text-right font-[Georgia] text-3xl text-[#102342] sm:px-7">
                  {formatQuoteDollars(quote.totalCents)}
                </td>
              </tr>
            </tfoot>
          </table>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 p-4 sm:flex-row sm:justify-end sm:px-7">
            <Link
              to="/request"
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
            >
              Edit delivery
            </Link>
            <Link
              to="/checkout"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[#c9a227] px-5 text-sm font-bold text-[#102342] shadow-sm transition hover:bg-[#dfbd4f]"
            >
              Continue to checkout
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </article>
      )}
    </main>
  )
}
