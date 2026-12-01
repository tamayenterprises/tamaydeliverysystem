import type { DeliveryPreference, PackageCategory } from './deliveryRequest'

export const CHECKOUT_STORAGE_KEY = 'tamay-checkout-draft'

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
}

export function saveCheckoutDraft(draft: CheckoutDraft) {
  sessionStorage.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify(draft))
}

export function loadCheckoutDraft(): CheckoutDraft | null {
  const saved = sessionStorage.getItem(CHECKOUT_STORAGE_KEY)
  if (!saved) return null
  try {
    return JSON.parse(saved) as CheckoutDraft
  } catch {
    return null
  }
}
