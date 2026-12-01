import { useEffect, useId, useRef, useState } from 'react'
import {
  getAddressDetails,
  placesConfiguration,
  suggestAddresses,
} from '../services/places'
import type { AddressSuggestion, SelectedAddress } from '../services/places'

type AddressFieldProps = {
  id: string
  value: string
  placeholder: string
  invalid?: boolean
  disabled?: boolean
  onValueChange: (value: string) => void
  onPlaceSelect: (place: SelectedAddress) => void
}

export function AddressField({
  id,
  value,
  placeholder,
  invalid = false,
  disabled = false,
  onValueChange,
  onPlaceSelect,
}: AddressFieldProps) {
  const listId = useId()
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([])
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const sessionToken = useRef(crypto.randomUUID())
  const requestId = useRef(0)
  const confirmedValue = useRef<string | null>(value)

  useEffect(() => {
    if (value === confirmedValue.current || !placesConfiguration.isComplete || value.trim().length < 3) {
      return
    }

    const token = sessionToken.current
    const currentRequest = ++requestId.current
    const timer = window.setTimeout(() => {
      setLoading(true)
      suggestAddresses(value.trim(), token)
        .then((next) => {
          if (currentRequest !== requestId.current) return
          setSuggestions(next)
          setHighlight(0)
          setOpen(next.length > 0)
          setError(null)
        })
        .catch((cause: unknown) => {
          if (currentRequest !== requestId.current) return
          setSuggestions([])
          setOpen(false)
          setError(cause instanceof Error ? cause.message : 'Address suggestions are unavailable.')
        })
        .finally(() => {
          if (currentRequest === requestId.current) setLoading(false)
        })
    }, 250)

    return () => window.clearTimeout(timer)
  }, [value])

  async function selectSuggestion(suggestion: AddressSuggestion) {
    setOpen(false)
    setSuggestions([])
    setLoading(true)
    setError(null)
    try {
      const place = await getAddressDetails(suggestion.placeId, sessionToken.current)
      sessionToken.current = crypto.randomUUID()
      confirmedValue.current = place.formattedAddress
      onPlaceSelect(place)
      onValueChange(place.formattedAddress)
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'That address could not be confirmed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative">
      <input
        id={id}
        className="mt-1.5 min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#12233d] outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-[#35558f] focus:ring-2 focus:ring-[#35558f]/15"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={invalid}
        autoComplete="off"
        disabled={disabled}
        value={value}
        placeholder={placeholder}
        onChange={(event) => {
          const next = event.target.value
          onValueChange(next)
          setError(null)
          if (next.trim().length < 3) {
            setSuggestions([])
            setOpen(false)
          }
        }}
        onFocus={() => {
          if (suggestions.length > 0) setOpen(true)
        }}
        onKeyDown={(event) => {
          if (!open || suggestions.length === 0) return
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setHighlight((current) => (current + 1) % suggestions.length)
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setHighlight((current) => (current - 1 + suggestions.length) % suggestions.length)
          } else if (event.key === 'Enter') {
            event.preventDefault()
            const suggestion = suggestions[highlight]
            if (suggestion) void selectSuggestion(suggestion)
          } else if (event.key === 'Escape') {
            setOpen(false)
          }
        }}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg"
        >
          {suggestions.map((suggestion, index) => (
            <li key={suggestion.placeId} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={index === highlight}
                className={`block w-full px-3 py-2.5 text-left text-sm ${
                  index === highlight ? 'bg-[#f2f5fa] text-[#102342]' : 'text-slate-700'
                }`}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setHighlight(index)}
                onClick={() => void selectSuggestion(suggestion)}
              >
                {suggestion.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      {loading && (
        <p className="mt-1.5 text-xs text-slate-500" role="status">Looking up addresses…</p>
      )}
      {!placesConfiguration.isComplete && (
        <p className="mt-1.5 text-xs text-amber-800">
          Address suggestions are off until a Google Places key is configured.
        </p>
      )}
      {error && <p className="mt-1.5 text-xs font-medium text-rose-700" role="alert">{error}</p>}
    </div>
  )
}
