import type { DeliveryPreference } from '../types/deliveryRequest'

export type DayPeriod = 'morning' | 'afternoon' | 'evening'

export type PeriodBounds = {
  preference: DayPeriod
  startMinutes: number
  endMinutes: number
}

export type OfferedWindow = {
  label: string
  starts_at: string
  ends_at: string
}

export const defaultPeriodBounds: PeriodBounds[] = [
  { preference: 'morning', startMinutes: 8 * 60, endMinutes: 12 * 60 },
  { preference: 'afternoon', startMinutes: 12 * 60, endMinutes: 17 * 60 },
  { preference: 'evening', startMinutes: 17 * 60, endMinutes: 20 * 60 },
]

export function minutesFromTime(value: string): number {
  const [hour, minute] = value.split(':').map(Number)
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return Number.NaN
  return hour * 60 + minute
}

export function periodForStart(startMinutes: number): DayPeriod {
  if (startMinutes < 12 * 60) return 'morning'
  if (startMinutes < 17 * 60) return 'afternoon'
  return 'evening'
}

export function boundsFromOfferedWindows(windows: OfferedWindow[]): PeriodBounds[] {
  const grouped = new Map<DayPeriod, PeriodBounds>()

  for (const window of windows) {
    const startMinutes = minutesFromTime(window.starts_at)
    const endMinutes = minutesFromTime(window.ends_at)
    if (!Number.isFinite(startMinutes) || !Number.isFinite(endMinutes) || endMinutes <= startMinutes) continue
    const preference = periodForStart(startMinutes)
    const current = grouped.get(preference)
    if (!current) {
      grouped.set(preference, { preference, startMinutes, endMinutes })
    } else {
      current.startMinutes = Math.min(current.startMinutes, startMinutes)
      current.endMinutes = Math.max(current.endMinutes, endMinutes)
    }
  }

  return (['morning', 'afternoon', 'evening'] as const)
    .map((preference) => grouped.get(preference))
    .filter((bounds): bounds is PeriodBounds => Boolean(bounds))
}

export function formatMinutes(minutes: number): string {
  const hour24 = Math.floor(minutes / 60)
  const minute = minutes % 60
  const suffix = hour24 >= 12 ? 'PM' : 'AM'
  const hour12 = hour24 % 12 || 12
  const minuteText = minute === 0 ? '' : `:${String(minute).padStart(2, '0')}`
  return `${hour12}${minuteText} ${suffix}`
}

export function formatPeriodRange(bounds: PeriodBounds): string {
  return `${formatMinutes(bounds.startMinutes)}–${formatMinutes(bounds.endMinutes)}`
}

export function periodRangeLabel(
  preference: DeliveryPreference | '',
  bounds: PeriodBounds[],
): string {
  const match = bounds.find((item) => item.preference === preference)
  return match ? formatPeriodRange(match) : ''
}

export function windowFitsPeriod(
  startMinutes: number,
  endMinutes: number,
  bounds: PeriodBounds,
): boolean {
  return startMinutes >= bounds.startMinutes && endMinutes <= bounds.endMinutes
}
