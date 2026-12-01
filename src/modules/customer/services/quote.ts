import type { DeliveryPreference, PackageCategory } from '../types/deliveryRequest'

export type CargoClass = 'courier' | 'lite' | 'pickup' | 'van'

export type DeliveryQuote = {
  totalCents: number
  medianCents: number
  serviceCents: number
  handlingCents: number
  miles: number
  cargoClass: CargoClass
  sampleCount: number
}

type QuoteInput = {
  miles: number
  category: PackageCategory
  weightPounds: number
  lengthInches: number
  widthInches: number
  heightInches: number
  preference: DeliveryPreference | ''
  specialHandling: string
}

const luggRates: Record<CargoClass, { base: number; perMile: number }> = {
  courier: { base: 3300, perMile: 120 },
  lite: { base: 5000, perMile: 181 },
  pickup: { base: 8300, perMile: 192 },
  van: { base: 11000, perMile: 220 },
}

function finiteInches(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0
}

export function cargoClass(input: {
  category: PackageCategory
  weightPounds: number
  lengthInches: number
  widthInches: number
  heightInches: number
}): CargoClass {
  const length = finiteInches(input.lengthInches)
  const width = finiteInches(input.widthInches)
  const height = finiteInches(input.heightInches)
  const maxSide = Math.max(length, width, height)
  const volumeCuFt = length > 0 && width > 0 && height > 0 ? (length * width * height) / 1728 : 0
  const heavy = input.weightPounds > 200 || volumeCuFt > 40 || maxSide > 72
  const twoPerson = input.weightPounds > 50 || volumeCuFt > 12 || maxSide > 48

  if (heavy || (input.category === 'construction' && input.weightPounds > 80)) return 'van'
  if (
    input.category === 'furniture'
    || input.category === 'appliance'
    || input.category === 'construction'
    || twoPerson
  ) {
    return 'pickup'
  }
  if (input.category === 'envelope') return 'courier'
  return 'lite'
}

function dropoffBandCents(miles: number): number {
  if (miles <= 10) return 3750
  if (miles <= 20) return 5000
  if (miles <= 40) return 7000
  return Math.round(7000 + (miles - 40) * 165)
}

function rateSamples(cargo: CargoClass, miles: number): number[] {
  const lugg = luggRates[cargo]
  const luggCents = Math.round(lugg.base + lugg.perMile * miles)

  if (cargo === 'courier') {
    return [luggCents, Math.round(2200 + 250 * miles), dropoffBandCents(miles)]
  }
  if (cargo === 'lite') {
    return [luggCents, Math.round(2200 + 250 * miles), Math.round(3520 + 250 * miles)]
  }
  if (cargo === 'pickup') {
    return [luggCents, Math.round(4500 + 225 * miles)]
  }
  return [
    Math.round(11000 + 220 * miles),
    Math.round(11000 + 298 * miles),
    Math.round(11000 + 375 * miles),
  ]
}

function median(values: number[]): number {
  const sorted = [...values].sort((left, right) => left - right)
  const middle = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 1) return sorted[middle]
  return Math.round((sorted[middle - 1] + sorted[middle]) / 2)
}

function serviceMultiplier(preference: DeliveryPreference | ''): number {
  if (preference === 'earliest_available') return 1.1
  if (preference === 'specific_two_hour_window') return 1.2
  return 1
}

export function medianDeliveryQuote(input: QuoteInput): DeliveryQuote {
  const cargo = cargoClass(input)
  const samples = rateSamples(cargo, Math.max(0, input.miles))
  const medianCents = median(samples)
  const timedCents = Math.round(medianCents * serviceMultiplier(input.preference))
  const handlingCents = input.specialHandling.trim() ? 2500 : 0

  return {
    totalCents: timedCents + handlingCents,
    medianCents,
    serviceCents: timedCents - medianCents,
    handlingCents,
    miles: Math.max(0, input.miles),
    cargoClass: cargo,
    sampleCount: samples.length,
  }
}

export function formatQuoteDollars(cents: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100)
}
