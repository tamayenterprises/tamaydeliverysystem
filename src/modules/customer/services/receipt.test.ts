import { describe, expect, it } from 'vitest'
import { medianDeliveryQuote } from './quote'
import { receiptCharges } from './receipt'

const box = {
  miles: 11.4,
  category: 'box' as const,
  weightPounds: 12,
  lengthInches: 128,
  widthInches: 100,
  heightInches: 45,
  preference: 'morning' as const,
  specialHandling: '',
}

describe('receipt charges', () => {
  it('lists the delivery charge without a handling line when instructions are empty', () => {
    const quote = medianDeliveryQuote(box)
    const charges = receiptCharges(quote, box.preference, box.specialHandling)

    expect(charges).toHaveLength(1)
    expect(charges[0]?.label).toBe('Delivery')
    expect(charges[0]?.cents).toBe(quote.medianCents)
    expect(charges[0]?.cents).toBe(quote.totalCents)
  })

  it('adds one flat special-handling charge after the instructions are complete', () => {
    const quote = medianDeliveryQuote({ ...box, specialHandling: 'Fragile items' })
    const charges = receiptCharges(quote, box.preference, 'Fragile items')

    expect(charges.map((charge) => charge.label)).toEqual(['Delivery', 'Special handling'])
    expect(charges[1]?.cents).toBe(2500)
    expect(charges.reduce((sum, charge) => sum + charge.cents, 0)).toBe(quote.totalCents)
  })

  it('shows the earliest-available share of the delivery charge', () => {
    const quote = medianDeliveryQuote({ ...box, preference: 'earliest_available' })
    const charges = receiptCharges(quote, 'earliest_available', '')

    expect(charges.map((charge) => charge.label)).toEqual(['Delivery', 'Earliest available'])
    expect(charges[1]?.detail).toBe('10% of the delivery charge')
    expect(charges[1]?.cents).toBe(quote.serviceCents)
    expect(charges.reduce((sum, charge) => sum + charge.cents, 0)).toBe(quote.totalCents)
  })

  it('shows the two-hour window share of the delivery charge', () => {
    const quote = medianDeliveryQuote({
      ...box,
      preference: 'specific_two_hour_window',
      specialHandling: 'Call on arrival',
    })
    const charges = receiptCharges(quote, 'specific_two_hour_window', 'Call on arrival')

    expect(charges.map((charge) => [charge.label, charge.cents])).toEqual([
      ['Delivery', quote.medianCents],
      ['Two-hour window', quote.serviceCents],
      ['Special handling', 2500],
    ])
    expect(charges[1]?.detail).toBe('20% of the delivery charge')
  })
})
