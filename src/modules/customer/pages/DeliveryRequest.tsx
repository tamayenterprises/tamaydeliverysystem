import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { FormEvent, ReactNode } from 'react'
import { AddressField } from '../components/AddressField'
import { drivingDistanceMeters } from '../services/drivingDistance'
import type { DrivingDistance } from '../services/drivingDistance'
import { medianDeliveryQuote } from '../services/quote'
import type { SelectedAddress } from '../services/places'
import { saveCheckoutDraft } from '../types/checkout'
import type { DeliveryRequestDraft, PackageCategory } from '../types/deliveryRequest'

const STORAGE_KEY = 'tamay-delivery-request-draft'

const initialDraft: DeliveryRequestDraft = {
  pickupAddress: '',
  pickupContactName: '',
  pickupContactEmail: '',
  pickupContactPhone: '',
  destinationAddress: '',
  recipientName: '',
  recipientPhone: '',
  deliveryPreference: '',
  deliveryDate: '',
  deliveryWindowId: '',
  packageCategory: 'box',
  description: '',
  lengthInches: '',
  widthInches: '',
  heightInches: '',
  weightPounds: '',
  specialHandling: '',
}

type StoredRequest = DeliveryRequestDraft & {
  pickupPoint?: SelectedAddress | null
  destinationPoint?: SelectedAddress | null
  drivingDistance?: DrivingDistance | null
}

function isSelectedAddress(value: unknown): value is SelectedAddress {
  if (!value || typeof value !== 'object') return false
  const point = value as SelectedAddress
  return typeof point.placeId === 'string'
    && typeof point.formattedAddress === 'string'
    && Number.isFinite(point.latitude)
    && Number.isFinite(point.longitude)
}

function isDrivingDistance(value: unknown): value is DrivingDistance {
  if (!value || typeof value !== 'object') return false
  const distance = value as DrivingDistance
  return Number.isFinite(distance.meters)
    && (distance.source === 'routes' || distance.source === 'estimated')
}

function readStoredRequest(): {
  draft: DeliveryRequestDraft
  pickupPoint: SelectedAddress | null
  destinationPoint: SelectedAddress | null
  drivingDistance: DrivingDistance | null
} {
  const empty = {
    draft: initialDraft,
    pickupPoint: null,
    destinationPoint: null,
    drivingDistance: null,
  }
  const saved = localStorage.getItem(STORAGE_KEY)
  if (!saved) return empty

  try {
    const parsed = JSON.parse(saved) as StoredRequest
    const storedText = (value: unknown, fallback: string) => (
      typeof value === 'string' ? value : fallback
    )
    const packageCategory = storedText(parsed.packageCategory, initialDraft.packageCategory)
    const draft: DeliveryRequestDraft = {
      ...initialDraft,
      pickupAddress: storedText(parsed.pickupAddress, ''),
      pickupContactName: storedText(parsed.pickupContactName, ''),
      pickupContactEmail: storedText(parsed.pickupContactEmail, ''),
      pickupContactPhone: storedText(parsed.pickupContactPhone, ''),
      destinationAddress: storedText(parsed.destinationAddress, ''),
      recipientName: storedText(parsed.recipientName, ''),
      recipientPhone: storedText(parsed.recipientPhone, ''),
      packageCategory: (
        packageCategory === 'box'
        || packageCategory === 'envelope'
        || packageCategory === 'furniture'
        || packageCategory === 'appliance'
        || packageCategory === 'construction'
        || packageCategory === 'other'
      ) ? packageCategory : initialDraft.packageCategory,
      description: storedText(parsed.description, ''),
      lengthInches: storedText(parsed.lengthInches, ''),
      widthInches: storedText(parsed.widthInches, ''),
      heightInches: storedText(parsed.heightInches, ''),
      weightPounds: storedText(parsed.weightPounds, ''),
      specialHandling: storedText(parsed.specialHandling, ''),
    }
    const pickupPoint = isSelectedAddress(parsed.pickupPoint)
      && parsed.pickupPoint.formattedAddress === draft.pickupAddress
      ? parsed.pickupPoint
      : null
    const destinationPoint = isSelectedAddress(parsed.destinationPoint)
      && parsed.destinationPoint.formattedAddress === draft.destinationAddress
      ? parsed.destinationPoint
      : null
    return {
      draft,
      pickupPoint,
      destinationPoint,
      drivingDistance: pickupPoint && destinationPoint && isDrivingDistance(parsed.drivingDistance)
        ? parsed.drivingDistance
        : null,
    }
  } catch {
    return empty
  }
}

const categoryOptions: Array<{ value: PackageCategory; label: string }> = [
  { value: 'box', label: 'Box or parcel' },
  { value: 'envelope', label: 'Envelope or document' },
  { value: 'furniture', label: 'Furniture' },
  { value: 'appliance', label: 'Appliance' },
  { value: 'construction', label: 'Construction material' },
  { value: 'other', label: 'Other' },
]

const fieldClass =
  'mt-1.5 min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#12233d] outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-[#35558f] focus:ring-2 focus:ring-[#35558f]/15'

function FormField({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: ReactNode
}) {
  return (
    <label className="block text-xs font-semibold text-slate-700 sm:text-sm">
      {label}
      {children}
      {error && <span className="mt-1.5 block text-xs font-medium text-rose-700">{error}</span>}
    </label>
  )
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

export function DeliveryRequest() {
  const navigate = useNavigate()
  const [storedRequest] = useState(readStoredRequest)
  const [draft, setDraft] = useState<DeliveryRequestDraft>(storedRequest.draft)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pickupPoint, setPickupPoint] = useState<SelectedAddress | null>(storedRequest.pickupPoint)
  const [destinationPoint, setDestinationPoint] = useState<SelectedAddress | null>(storedRequest.destinationPoint)
  const [drivingDistance, setDrivingDistance] = useState<DrivingDistance | null>(storedRequest.drivingDistance)
  const [distanceNote, setDistanceNote] = useState<string | null>(null)

  useEffect(() => {
    if (!pickupPoint || !destinationPoint) return

    let active = true
    drivingDistanceMeters(pickupPoint, destinationPoint)
      .then((distance) => {
        if (!active) return
        setDrivingDistance(distance)
        setDistanceNote(
          distance.source === 'routes'
            ? null
            : 'Driving directions were unavailable, so the miles are an estimate from the two locations.',
        )
      })
      .catch((cause: unknown) => {
        if (!active) return
        setDrivingDistance(null)
        setDistanceNote(cause instanceof Error ? cause.message : 'Driving distance is unavailable.')
      })

    return () => {
      active = false
    }
  }, [pickupPoint, destinationPoint])

  function updateField<K extends keyof DeliveryRequestDraft>(
    field: K,
    value: DeliveryRequestDraft[K],
  ) {
    setDraft((current) => ({ ...current, [field]: value }))
    setErrors((current) => {
      if (!(field in current)) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  function validate() {
    const nextErrors: Record<string, string> = {}
    if (!draft.pickupAddress.trim()) nextErrors.pickupAddress = 'Enter the pickup address.'
    if (!draft.pickupContactName.trim()) nextErrors.pickupContactName = 'Enter a contact name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.pickupContactEmail.trim())) {
      nextErrors.pickupContactEmail = 'Enter a contact email.'
    }
    if (!draft.pickupContactPhone.trim()) nextErrors.pickupContactPhone = 'Enter a contact phone number.'
    if (!draft.destinationAddress.trim()) nextErrors.destinationAddress = 'Enter the destination address.'
    if (!draft.recipientName.trim()) nextErrors.recipientName = 'Enter the recipient name.'
    if (!draft.recipientPhone.trim()) nextErrors.recipientPhone = 'Enter the recipient phone number.'
    if (!draft.description.trim()) nextErrors.description = 'Describe the package.'
    if (!draft.weightPounds.trim() || !Number.isFinite(Number(draft.weightPounds)) || Number(draft.weightPounds) <= 0) {
      nextErrors.weightPounds = 'Enter a weight greater than zero.'
    }
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const weightPounds = Number(draft.weightPounds)
  const quote = useMemo(() => {
    if (!drivingDistance || !Number.isFinite(weightPounds) || weightPounds <= 0) return null
    return medianDeliveryQuote({
      miles: drivingDistance.meters / 1609.344,
      category: draft.packageCategory,
      weightPounds,
      lengthInches: Number(draft.lengthInches),
      widthInches: Number(draft.widthInches),
      heightInches: Number(draft.heightInches),
      preference: '',
      specialHandling: draft.specialHandling,
    })
  }, [
    drivingDistance,
    draft.packageCategory,
    weightPounds,
    draft.lengthInches,
    draft.widthInches,
    draft.heightInches,
    draft.specialHandling,
  ])

  function clearDraft() {
    localStorage.removeItem(STORAGE_KEY)
    setDraft(initialDraft)
    setErrors({})
    setPickupPoint(null)
    setDestinationPoint(null)
    setDrivingDistance(null)
    setDistanceNote(null)
  }

  function reviewTotal() {
    if (!quote || !pickupPoint || !destinationPoint || !drivingDistance) return
    if (!validate()) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        ...draft,
        pickupAddress: pickupPoint.formattedAddress,
        destinationAddress: destinationPoint.formattedAddress,
        pickupPoint,
        destinationPoint,
        drivingDistance,
      }))
    } catch {
      setDistanceNote('This browser could not keep the delivery details for editing.')
    }
    saveCheckoutDraft({
      miles: quote.miles,
      category: draft.packageCategory,
      weightPounds,
      lengthInches: Number(draft.lengthInches) || 0,
      widthInches: Number(draft.widthInches) || 0,
      heightInches: Number(draft.heightInches) || 0,
      preference: '',
      specialHandling: draft.specialHandling,
      pickupAddress: pickupPoint.formattedAddress,
      destinationAddress: destinationPoint.formattedAddress,
      totalCents: quote.totalCents,
      description: draft.description,
      pickupContactName: draft.pickupContactName,
      pickupContactEmail: draft.pickupContactEmail,
      pickupContactPhone: draft.pickupContactPhone,
      recipientName: draft.recipientName,
      recipientPhone: draft.recipientPhone,
      deliveryDate: '',
      distanceEstimated: drivingDistance.source === 'estimated',
      scheduleDetail: '',
    })
    navigate('/request/review')
  }

  function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (quote && pickupPoint && destinationPoint && drivingDistance) reviewTotal()
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-9">
      <div className="mb-5 sm:mb-6">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.17em] text-[#8c7117] sm:text-xs">
          Delivery request
        </p>
        <h1 className="mt-1.5 font-[Georgia] text-[27px] leading-tight text-[#102342] sm:text-3xl">
          Tell us about your delivery
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Share the pickup, destination, and package. The next page shows the amount due
          before checkout.
        </p>
      </div>

      <form
        onSubmit={submitRequest}
        className="overflow-visible rounded-xl border border-slate-200 bg-white shadow-[0_8px_30px_rgba(16,35,66,0.07)]"
      >
        <div className="space-y-5 p-4 sm:space-y-6 sm:p-6 md:p-7">
          <section aria-labelledby="pickup-heading">
            <SectionHeading id="pickup-heading" number="01" title="Pickup" />
            <div className="grid grid-cols-2 gap-x-3 gap-y-3 sm:gap-x-4">
              <div className="col-span-2">
                <label htmlFor="pickup-address" className="block text-xs font-semibold text-slate-700 sm:text-sm">
                  Pickup address
                </label>
                <AddressField
                  id="pickup-address"
                  value={draft.pickupAddress}
                  placeholder="Street, city, state, ZIP code"
                  invalid={Boolean(errors.pickupAddress)}
                  onValueChange={(value) => {
                    updateField('pickupAddress', value)
                    setPickupPoint((current) => current?.formattedAddress === value ? current : null)
                    setDrivingDistance(null)
                  }}
                  onPlaceSelect={(place) => {
                    setPickupPoint(place)
                    setDistanceNote(null)
                  }}
                />
                {errors.pickupAddress && (
                  <span className="mt-1.5 block text-xs font-medium text-rose-700">{errors.pickupAddress}</span>
                )}
              </div>
              <FormField label="Contact name" error={errors.pickupContactName}>
                <input
                  className={fieldClass}
                  autoComplete="name"
                  value={draft.pickupContactName}
                  onChange={(event) => updateField('pickupContactName', event.target.value)}
                  aria-invalid={Boolean(errors.pickupContactName)}
                />
              </FormField>
              <FormField label="Contact phone" error={errors.pickupContactPhone}>
                <input
                  className={fieldClass}
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  value={draft.pickupContactPhone}
                  onChange={(event) => updateField('pickupContactPhone', event.target.value)}
                  aria-invalid={Boolean(errors.pickupContactPhone)}
                />
              </FormField>
              <div className="col-span-2">
                <FormField label="Contact email" error={errors.pickupContactEmail}>
                  <input
                    className={fieldClass}
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    value={draft.pickupContactEmail}
                    onChange={(event) => updateField('pickupContactEmail', event.target.value)}
                    aria-invalid={Boolean(errors.pickupContactEmail)}
                  />
                </FormField>
              </div>
            </div>
          </section>

          <section className="border-t border-slate-200 pt-5 sm:pt-6" aria-labelledby="destination-heading">
            <SectionHeading id="destination-heading" number="02" title="Destination" />
            <div className="grid grid-cols-2 gap-x-3 gap-y-3 sm:gap-x-4">
              <div className="col-span-2">
                <label htmlFor="destination-address" className="block text-xs font-semibold text-slate-700 sm:text-sm">
                  Destination address
                </label>
                <AddressField
                  id="destination-address"
                  value={draft.destinationAddress}
                  placeholder="Street, city, state, ZIP code"
                  invalid={Boolean(errors.destinationAddress)}
                  onValueChange={(value) => {
                    updateField('destinationAddress', value)
                    setDestinationPoint((current) => current?.formattedAddress === value ? current : null)
                    setDrivingDistance(null)
                  }}
                  onPlaceSelect={(place) => {
                    setDestinationPoint(place)
                    setDistanceNote(null)
                  }}
                />
                {errors.destinationAddress && (
                  <span className="mt-1.5 block text-xs font-medium text-rose-700">{errors.destinationAddress}</span>
                )}
              </div>
              <FormField label="Recipient name" error={errors.recipientName}>
                <input
                  className={fieldClass}
                  autoComplete="name"
                  value={draft.recipientName}
                  onChange={(event) => updateField('recipientName', event.target.value)}
                  aria-invalid={Boolean(errors.recipientName)}
                />
              </FormField>
              <FormField label="Recipient phone" error={errors.recipientPhone}>
                <input
                  className={fieldClass}
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  value={draft.recipientPhone}
                  onChange={(event) => updateField('recipientPhone', event.target.value)}
                  aria-invalid={Boolean(errors.recipientPhone)}
                />
              </FormField>
            </div>
            {pickupPoint && destinationPoint && !drivingDistance && (
              <p role="status" className="mt-3 text-sm text-slate-600">
                {distanceNote ?? 'Checking the driving distance…'}
              </p>
            )}
          </section>

          <section className="border-t border-slate-200 pt-5 sm:pt-6" aria-labelledby="package-heading">
            <SectionHeading id="package-heading" number="03" title="Package" />
            <div className="grid grid-cols-2 gap-x-3 gap-y-3 sm:gap-x-4">
              <FormField label="Package category">
                <select
                  className={fieldClass}
                  value={draft.packageCategory}
                  onChange={(event) => updateField('packageCategory', event.target.value as PackageCategory)}
                >
                  {categoryOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </FormField>
              <FormField label="Package description" error={errors.description}>
                <input
                  className={fieldClass}
                  value={draft.description}
                  onChange={(event) => updateField('description', event.target.value)}
                  placeholder="Example: boxed tool set"
                  aria-invalid={Boolean(errors.description)}
                />
              </FormField>
              <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:grid-cols-4">
                {[
                  ['lengthInches', 'Length', 'in'],
                  ['widthInches', 'Width', 'in'],
                  ['heightInches', 'Height', 'in'],
                  ['weightPounds', 'Weight', 'lb'],
                ].map(([field, label, unit]) => (
                  <FormField
                    key={field}
                    label={`${label} (${unit})`}
                    error={field === 'weightPounds' ? errors.weightPounds : undefined}
                  >
                    <input
                      className={fieldClass}
                      type="number"
                      min="0"
                      step="0.1"
                      inputMode="decimal"
                      value={draft[field as keyof DeliveryRequestDraft]}
                      onChange={(event) =>
                        updateField(field as keyof DeliveryRequestDraft, event.target.value)
                      }
                      aria-invalid={field === 'weightPounds' && Boolean(errors.weightPounds)}
                    />
                  </FormField>
                ))}
              </div>
              <FormField label="Special handling (optional)">
                <textarea
                  className={`${fieldClass} min-h-20 resize-y`}
                  value={draft.specialHandling}
                  onChange={(event) => updateField('specialHandling', event.target.value)}
                  placeholder="Fragile items, loading assistance, or other instructions"
                />
              </FormField>
            </div>
          </section>
        </div>

        <div className="border-t border-slate-200 bg-slate-50 p-4 sm:flex sm:items-center sm:justify-between sm:px-6 sm:py-4 md:px-7">
          <p className="mb-3 text-xs leading-5 text-slate-500 sm:mb-0">
            {pickupPoint && destinationPoint && drivingDistance && !quote
              ? 'Enter a package weight to review the amount due.'
              : quote
                ? 'Review total opens the receipt. Tamay receives the request after payment.'
                : 'Your details stay in this browser. The receipt on the next page shows the amount due.'}
          </p>
          <div className="flex gap-2 sm:justify-end">
            <button
              type="button"
              onClick={clearDraft}
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35558f]"
            >
              Clear
            </button>
            <button
              type="submit"
              disabled={!quote}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md bg-[#c9a227] px-5 text-sm font-bold text-[#102342] shadow-sm transition hover:bg-[#dfbd4f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35558f] disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
            >
              Review total
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </form>

      <p className="mx-auto mt-4 flex max-w-4xl items-start gap-2 px-1 text-xs leading-5 text-slate-500">
        <svg className="mt-0.5 h-4 w-4 shrink-0 text-[#35558f]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3 4.5 6v5.5c0 4.2 3.2 7.7 7.5 9.5 4.3-1.8 7.5-5.3 7.5-9.5V6L12 3Z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="m9 12 2 2 4-4" />
        </svg>
        The receipt shows the amount due. Card details are entered at checkout and handled by Stripe.
      </p>
    </main>
  )
}
