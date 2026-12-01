import { describe, expect, it } from 'vitest'
import { deliveryNotice } from './deliveryNotice'

const request = {
  pickupAddress: '100 Pearl St, Hartford, CT 06103, USA',
  pickupContactName: 'Alex Rivera',
  pickupContactPhone: '8605550101',
  destinationAddress: '265 College St, New Haven, CT 06510, USA',
  recipientName: 'Jordan Lee',
  recipientPhone: '8605550199',
  preference: 'morning' as const,
  deliveryDate: '2026-12-02',
  category: 'box' as const,
  description: 'Boxed tool set',
  lengthInches: 128,
  widthInches: 100,
  heightInches: 45,
  weightPounds: 12,
  specialHandling: 'Fragile items',
  miles: 38.9,
  cargoClass: 'van' as const,
  totalCents: 25096,
  distanceEstimated: false,
}

describe('delivery notice', () => {
  it('names the customer and includes the amount due', () => {
    const notice = deliveryNotice(request)

    expect(notice._subject).toBe('New Tamay delivery request from Alex Rivera')
    expect(notice['Pickup address']).toBe(request.pickupAddress)
    expect(notice['Destination address']).toBe(request.destinationAddress)
    expect(notice.Schedule).toBe('Morning delivery')
    expect(notice['Delivery date']).toBe('December 2, 2026')
    expect(notice.Package).toBe('Box or parcel')
    expect(notice['Special handling']).toBe('Fragile items')
    expect(notice.Distance).toBe('38.9 miles')
    expect(notice['Load type']).toBe('Large load')
    expect(notice['Amount due']).toBe('$250.96')
  })

  it('marks missing optional details and an estimated distance', () => {
    const notice = deliveryNotice({
      ...request,
      pickupContactName: ' ',
      specialHandling: '',
      deliveryDate: '',
      lengthInches: 0,
      distanceEstimated: true,
    })

    expect(notice._subject).toBe('New Tamay delivery request from Jordan Lee')
    expect(notice['Pickup contact']).toBe('Not provided')
    expect(notice['Special handling']).toBe('None')
    expect(notice['Delivery date']).toBe('Not selected')
    expect(notice['Length (in)']).toBe('Not provided')
    expect(notice.Distance).toBe('38.9 miles (estimated from the two locations)')
  })
})