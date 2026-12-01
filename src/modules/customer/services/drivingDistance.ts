import { placesConfiguration } from './places'

export type DrivingDistance = {
  meters: number
  source: 'routes' | 'estimated'
}

type LatLng = {
  latitude: number
  longitude: number
}

function toRadians(degrees: number): number {
  return degrees * Math.PI / 180
}

export function straightLineMeters(origin: LatLng, destination: LatLng): number {
  const earthRadius = 6_371_000
  const latitudeDelta = toRadians(destination.latitude - origin.latitude)
  const longitudeDelta = toRadians(destination.longitude - origin.longitude)
  const originLatitude = toRadians(origin.latitude)
  const destinationLatitude = toRadians(destination.latitude)
  const a = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(originLatitude) * Math.cos(destinationLatitude) * Math.sin(longitudeDelta / 2) ** 2
  return 2 * earthRadius * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export async function drivingDistanceMeters(
  origin: LatLng,
  destination: LatLng,
): Promise<DrivingDistance> {
  const apiKey = import.meta.env.VITE_GOOGLE_PLACES_API_KEY?.trim()
  if (placesConfiguration.isComplete && apiKey) {
    try {
      const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': 'routes.distanceMeters',
        },
        body: JSON.stringify({
          origin: {
            location: {
              latLng: { latitude: origin.latitude, longitude: origin.longitude },
            },
          },
          destination: {
            location: {
              latLng: { latitude: destination.latitude, longitude: destination.longitude },
            },
          },
          travelMode: 'DRIVE',
        }),
      })
      if (response.ok) {
        const body = await response.json() as { routes?: Array<{ distanceMeters?: number }> }
        const meters = body.routes?.[0]?.distanceMeters
        if (typeof meters === 'number' && meters >= 0) {
          return { meters, source: 'routes' }
        }
      }
    } catch {
      // Fall through to the road-adjusted straight-line estimate.
    }
  }

  return {
    meters: straightLineMeters(origin, destination) * 1.3,
    source: 'estimated',
  }
}
