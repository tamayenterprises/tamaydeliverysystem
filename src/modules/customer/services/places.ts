export type AddressSuggestion = {
  placeId: string
  label: string
}

export type SelectedAddress = {
  placeId: string
  formattedAddress: string
  latitude: number
  longitude: number
}

type AutocompleteResponse = {
  suggestions?: Array<{
    placePrediction?: {
      placeId?: string
      text?: { text?: string }
    }
  }>
}

type PlaceDetailsResponse = {
  formattedAddress?: string
  location?: { latitude?: number; longitude?: number }
}

const placesKey = import.meta.env.VITE_GOOGLE_PLACES_API_KEY?.trim()

export const placesConfiguration = {
  isComplete: Boolean(placesKey),
}

function requirePlacesKey(): string {
  if (!placesKey) {
    throw new Error('Address suggestions need a Google Places API key.')
  }
  return placesKey
}

async function googleMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = await response.json() as { error?: { message?: string } }
    return body.error?.message || `${fallback} (${response.status})`
  } catch {
    return `${fallback} (${response.status})`
  }
}

export async function suggestAddresses(
  input: string,
  sessionToken: string,
): Promise<AddressSuggestion[]> {
  const response = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': requirePlacesKey(),
      'X-Goog-FieldMask': 'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text',
    },
    body: JSON.stringify({
      input,
      sessionToken,
      includedRegionCodes: ['us'],
      regionCode: 'us',
      languageCode: 'en',
      locationBias: {
        circle: {
          center: { latitude: 41.6, longitude: -72.7 },
          radius: 50000,
        },
      },
    }),
  })

  if (!response.ok) {
    throw new Error(await googleMessage(response, 'Address suggestions are unavailable'))
  }

  const body = await response.json() as AutocompleteResponse
  return (body.suggestions ?? []).flatMap((suggestion) => {
    const placeId = suggestion.placePrediction?.placeId
    const label = suggestion.placePrediction?.text?.text
    if (!placeId || !label) return []
    return [{ placeId, label }]
  })
}

export async function getAddressDetails(
  placeId: string,
  sessionToken: string,
): Promise<SelectedAddress> {
  const url = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`)
  url.searchParams.set('sessionToken', sessionToken)

  const response = await fetch(url, {
    headers: {
      'X-Goog-Api-Key': requirePlacesKey(),
      'X-Goog-FieldMask': 'formattedAddress,location',
    },
  })

  if (!response.ok) {
    throw new Error(await googleMessage(response, 'That address could not be confirmed'))
  }

  const body = await response.json() as PlaceDetailsResponse
  const latitude = body.location?.latitude
  const longitude = body.location?.longitude
  if (!body.formattedAddress || latitude == null || longitude == null) {
    throw new Error('That address did not include a street location.')
  }

  return {
    placeId,
    formattedAddress: body.formattedAddress,
    latitude,
    longitude,
  }
}
