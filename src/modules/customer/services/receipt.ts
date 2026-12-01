import type { DeliveryPreference, PackageCategory } from '../types/deliveryRequest'
import type { CheckoutDraft } from '../types/checkout'
import type { CargoClass, DeliveryQuote } from './quote'
import { medianDeliveryQuote } from './quote'

export type ReceiptCharge = {
  label: string
  detail: string
  cents: number
}

const categoryLabels: Record<PackageCategory, string> = {
  box: 'Box or parcel',
  envelope: 'Envelope or document',
  furniture: 'Furniture',
  appliance: 'Appliance',
  construction: 'Construction material',
  other: 'Other',
}

const preferenceLabels: Record<DeliveryPreference, string> = {
  earliest_available: 'Earliest available',
  morning: 'Morning delivery',
  afternoon: 'Afternoon delivery',
  evening: 'Evening delivery',
  specific_two_hour_window: 'Specific 2-hour window',
  specific_date: 'Specific date',
  appointment_delivery: 'Appointment delivery',
}

const cargoLabels: Record<CargoClass, string> = {
  courier: 'Car-sized parcel',
  lite: 'Small shipment',
  pickup: 'Two-person load',
  van: 'Large load',
}

export function categoryLabel(category: PackageCategory): string {
  return categoryLabels[category]
}

export function preferenceLabel(preference: DeliveryPreference | ''): string {
  return preference ? preferenceLabels[preference] : 'No time selected'
}

export function cargoLabel(cargo: CargoClass): string {
  return cargoLabels[cargo]
}

export function quoteFromCheckoutDraft(draft: CheckoutDraft): DeliveryQuote {
  return medianDeliveryQuote({
    miles: draft.miles,
    category: draft.category,
    weightPounds: draft.weightPounds,
    lengthInches: draft.lengthInches,
    widthInches: draft.widthInches,
    heightInches: draft.heightInches,
    preference: draft.preference,
    specialHandling: draft.specialHandling,
  })
}

export function receiptCharges(
  quote: DeliveryQuote,
  preference: DeliveryPreference | '',
  specialHandling: string,
): ReceiptCharge[] {
  const charges: ReceiptCharge[] = [
    {
      label: 'Delivery',
      detail: `${quote.miles.toFixed(1)} miles, ${cargoLabel(quote.cargoClass).toLowerCase()}`,
      cents: quote.medianCents,
    },
  ]

  if (quote.serviceCents !== 0 && preference === 'earliest_available') {
    charges.push({
      label: 'Earliest available',
      detail: '10% of the delivery charge',
      cents: quote.serviceCents,
    })
  }

  if (quote.serviceCents !== 0 && preference === 'specific_two_hour_window') {
    charges.push({
      label: 'Two-hour window',
      detail: '20% of the delivery charge',
      cents: quote.serviceCents,
    })
  }

  if (quote.handlingCents !== 0 && specialHandling.trim()) {
    charges.push({
      label: 'Special handling',
      detail: 'Flat charge for the handling instructions',
      cents: quote.handlingCents,
    })
  }

  return charges
}
