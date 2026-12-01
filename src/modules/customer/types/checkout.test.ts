import { describe, expect, it } from 'vitest'
import { checkoutContactFromDraft, type CheckoutDraft } from './checkout'

const draft: CheckoutDraft = {
  miles: 10,
  category: 'box',
  weightPounds: 12,
  lengthInches: 10,
  widthInches: 10,
  heightInches: 10,
  preference: '',
  specialHandling: '',
  pickupAddress: '100 Pearl St, Hartford, CT',
  destinationAddress: '265 College St, New Haven, CT',
  totalCents: 1000,
  description: 'Box',
  pickupContactName: 'Alex Rivera',
  pickupContactEmail: 'alex@example.com',
  pickupContactPhone: '8605550101',
  recipientName: 'Jordan Lee',
  recipientPhone: '8605550199',
  deliveryDate: '',
  distanceEstimated: false,
  scheduleDetail: '',
}

describe('checkout contact', () => {
  it('uses the pickup contact already entered on the request', () => {
    expect(checkoutContactFromDraft(draft)).toEqual({
      name: 'Alex Rivera',
      email: 'alex@example.com',
      phone: '8605550101',
    })
  })

  it('falls back to the recipient when the pickup contact is blank', () => {
    expect(checkoutContactFromDraft({
      ...draft,
      pickupContactName: ' ',
      pickupContactEmail: ' ',
      pickupContactPhone: '',
    })).toEqual({
      name: 'Jordan Lee',
      email: '',
      phone: '8605550199',
    })
  })
})
