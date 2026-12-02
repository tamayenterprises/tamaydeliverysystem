import type { DeliveryPreference, PackageCategory } from './deliveryRequest'

export const CHECKOUT_STORAGE_KEY = 'tamay-checkout-draft'

const categories = new Set<PackageCategory>([
  'box',
  'envelope',
  'furniture',
  'appliance',
  'construction',
  'other',
])

const preferences = new Set<DeliveryPreference>([
  'earliest_available',
  'morning',
  'afternoon',
  'evening',
  'specific_two_hour_window',
  'specific_date',
  'appointment_delivery',
])

export type CheckoutDraft = {
  miles: number
  category: PackageCategory
  weightPounds: number
  lengthInches: number
  widthInches: number
  heightInches: number
  preference: DeliveryPreference | ''
  specialHandling: string
  pickupAddress: string
  destinationAddress: string
  totalCents: number
  description: string
  pickupContactName: string
  pickupContactEmail: string
  pickupContactPhone: string
  recipientName: string
  recipientPhone: string
  deliveryDate: string
  distanceEstimated: boolean
  scheduleDetail: string
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function finiteNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

export function checkoutContactFromDraft(draft: CheckoutDraft) {
  return {
    name: draft.pickupContactName.trim() || draft.recipientName.trim(),
    email: draft.pickupContactEmail.trim(),
    phone: draft.pickupContactPhone.trim() || draft.recipientPhone.trim(),
  }
}

export function saveCheckoutDraft(draft: CheckoutDraft) {
  sessionStorage.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify(draft))
}

export function loadCheckoutDraft(): CheckoutDraft | null {
  const saved = sessionStorage.getItem(CHECKOUT_STORAGE_KEY)
  if (!saved) return null

  try {
    const parsed = JSON.parse(saved) as Partial<CheckoutDraft>
    const category = parsed.category
    const preference = parsed.preference ?? ''
    const miles = finiteNumber(parsed.miles, Number.NaN)
    const weightPounds = finiteNumber(parsed.weightPounds, Number.NaN)
    const pickupAddress = text(parsed.pickupAddress).trim()
    const destinationAddress = text(parsed.destinationAddress).trim()

    if (!category || !categories.has(category)) return null
    if (preference && !preferences.has(preference)) return null
    if (!pickupAddress || !destinationAddress) return null
    if (!Number.isFinite(miles) || miles < 0 || miles > 3000) return null
    if (!Number.isFinite(weightPounds) || weightPounds <= 0) return null

    return {
      miles,
      category,
      weightPounds,
      lengthInches: Math.max(0, finiteNumber(parsed.lengthInches)),
      widthInches: Math.max(0, finiteNumber(parsed.widthInches)),
      heightInches: Math.max(0, finiteNumber(parsed.heightInches)),
      preference,
      specialHandling: text(parsed.specialHandling),
      pickupAddress,
      destinationAddress,
      totalCents: Math.max(0, finiteNumber(parsed.totalCents)),
      description: text(parsed.description),
      pickupContactName: text(parsed.pickupContactName),
      pickupContactEmail: text(parsed.pickupContactEmail),
      pickupContactPhone: text(parsed.pickupContactPhone),
      recipientName: text(parsed.recipientName),
      recipientPhone: text(parsed.recipientPhone),
      deliveryDate: text(parsed.deliveryDate),
      distanceEstimated: parsed.distanceEstimated === true,
      scheduleDetail: text(parsed.scheduleDetail),
    }
  } catch {
    return null
  }
}
