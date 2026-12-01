import { describe, expect, it } from 'vitest'
import {
  boundsFromOfferedWindows,
  defaultPeriodBounds,
  formatPeriodRange,
  periodForStart,
  windowFitsPeriod,
} from './schedulePeriods'

describe('delivery periods', () => {
  it('formats the standard morning, afternoon, and evening ranges', () => {
    expect(defaultPeriodBounds.map(formatPeriodRange)).toEqual([
      '8 AM–12 PM',
      '12 PM–5 PM',
      '5 PM–8 PM',
    ])
  })

  it('uses the company’s windows instead of the standard ranges', () => {
    const bounds = boundsFromOfferedWindows([
      { label: 'Morning', starts_at: '09:00:00', ends_at: '11:00:00' },
      { label: 'Late morning', starts_at: '11:00:00', ends_at: '13:00:00' },
      { label: 'Evening', starts_at: '17:30:00', ends_at: '19:00:00' },
    ])

    expect(bounds.map((item) => [item.preference, formatPeriodRange(item)])).toEqual([
      ['morning', '9 AM–1 PM'],
      ['evening', '5:30 PM–7 PM'],
    ])
    expect(periodForStart(11 * 60)).toBe('morning')
    expect(windowFitsPeriod(9 * 60, 11 * 60, bounds[0])).toBe(true)
    expect(windowFitsPeriod(17 * 60 + 30, 19 * 60, bounds[1])).toBe(true)
  })
})
