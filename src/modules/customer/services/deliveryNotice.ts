import type { PackageCategory } from '../types/deliveryRequest'
import type { CargoClass } from './quote'
import { formatQuoteDollars } from './quote'
import { cargoLabel, categoryLabel } from './receipt'

export const FORMSPREE_FORM_ID = 'xbgondba'

export type DeliveryNotice = {
  _subject: string
  'Pickup address': string
  'Pickup contact': string
  'Pickup email': string
  'Pickup phone': string
  'Destination address': string
  'Recipient name': string
  'Recipient phone': string
  Package: string
  Description: string
  'Length (in)': string
  'Width (in)': string
  'Height (in)': string
  'Weight (lb)': string
  'Special handling': string
  Distance: string
  'Load type': string
  'Amount due': string
}

function provided(value: string): string {
  const trimmed = value.trim()
  return trimmed || 'Not provided'
}

function inches(value: number): string {
  return Number.isFinite(value) && value > 0 ? String(value) : 'Not provided'
}

export function deliveryNotice(input: {
  pickupAddress: string
  pickupContactName: string
  pickupContactEmail: string
  pickupContactPhone: string
  destinationAddress: string
  recipientName: string
  recipientPhone: string
  category: PackageCategory
  description: string
  lengthInches: number
  widthInches: number
  heightInches: number
  weightPounds: number
  specialHandling: string
  miles: number
  cargoClass: CargoClass
  totalCents: number
  distanceEstimated: boolean
}): DeliveryNotice {
  const contact = input.pickupContactName.trim() || input.recipientName.trim() || 'a customer'
  const distance = `${input.miles.toFixed(1)} miles${
    input.distanceEstimated ? ' (estimated from the two locations)' : ''
  }`

  return {
    _subject: `New Tamay delivery request from ${contact}`,
    'Pickup address': input.pickupAddress,
    'Pickup contact': provided(input.pickupContactName),
    'Pickup email': provided(input.pickupContactEmail),
    'Pickup phone': provided(input.pickupContactPhone),
    'Destination address': input.destinationAddress,
    'Recipient name': provided(input.recipientName),
    'Recipient phone': provided(input.recipientPhone),
    Package: categoryLabel(input.category),
    Description: provided(input.description),
    'Length (in)': inches(input.lengthInches),
    'Width (in)': inches(input.widthInches),
    'Height (in)': inches(input.heightInches),
    'Weight (lb)': String(input.weightPounds),
    'Special handling': input.specialHandling.trim() || 'None',
    Distance: distance,
    'Load type': cargoLabel(input.cargoClass),
    'Amount due': formatQuoteDollars(input.totalCents),
  }
}
