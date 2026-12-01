import { describe, expect, it } from 'vitest'
import { cargoClass, medianDeliveryQuote } from './quote'

const parcel = {
  category: 'envelope' as const,
  weightPounds: 2,
  lengthInches: 0,
  widthInches: 0,
  heightInches: 0,
  preference: '' as const,
  specialHandling: '',
}

describe('median delivery quote', () => {
  it('uses the middle published rate for a car-sized parcel', () => {
    const quote = medianDeliveryQuote({ ...parcel, miles: 10 })

    expect(quote.cargoClass).toBe('courier')
    expect(quote.sampleCount).toBe(3)
    expect(quote.medianCents).toBe(4500)
    expect(quote.totalCents).toBe(4500)
  })

  it('prices a regular box from the lite rate cards', () => {
    expect(cargoClass({
      category: 'box',
      weightPounds: 30,
      lengthInches: 18,
      widthInches: 12,
      heightInches: 12,
    })).toBe('lite')

    const quote = medianDeliveryQuote({
      ...parcel,
      category: 'box',
      weightPounds: 30,
      lengthInches: 18,
      widthInches: 12,
      heightInches: 12,
      miles: 8,
    })

    expect(quote.medianCents).toBe(5520)
    expect(quote.totalCents).toBe(5520)
  })

  it('uses the midpoint of the two large-item rate cards', () => {
    const quote = medianDeliveryQuote({
      ...parcel,
      category: 'appliance',
      weightPounds: 180,
      miles: 10,
    })

    expect(quote.cargoClass).toBe('pickup')
    expect(quote.medianCents).toBe(8485)
    expect(quote.totalCents).toBe(8485)
  })

  it('adds the published earliest and two-hour premiums, then handling', () => {
    const earliest = medianDeliveryQuote({
      ...parcel,
      category: 'appliance',
      weightPounds: 180,
      miles: 10,
      preference: 'earliest_available',
    })
    const windowQuote = medianDeliveryQuote({
      ...parcel,
      category: 'appliance',
      weightPounds: 180,
      miles: 10,
      preference: 'specific_two_hour_window',
      specialHandling: 'Bring a dolly',
    })

    expect(earliest.serviceCents).toBe(849)
    expect(earliest.totalCents).toBe(9334)
    expect(windowQuote.serviceCents).toBe(1697)
    expect(windowQuote.handlingCents).toBe(2500)
    expect(windowQuote.totalCents).toBe(12682)
  })

  it('moves an oversized construction load onto the van cards', () => {
    expect(cargoClass({
      category: 'construction',
      weightPounds: 240,
      lengthInches: 96,
      widthInches: 20,
      heightInches: 8,
    })).toBe('van')
  })
})
