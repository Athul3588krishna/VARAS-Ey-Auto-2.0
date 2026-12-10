export const DEFAULT_LOCATION = {
  city: 'Valanchery',
  label: 'Valanchery, Kerala',
  lat: 10.8856,
  lng: 76.0736,
  isLive: false,
}

export function buildLocalRoutes(city = DEFAULT_LOCATION.city) {
  const place = city || DEFAULT_LOCATION.city
  return [
    { id: 'stand', label: `${place} Bus Stand -> ${place} Junction`, distance: 3.5, eta: '2 min', driver: 'KL-55-CD-4821' },
    { id: 'hospital', label: `${place} Town -> Bypass Road`, distance: 5.5, eta: '3 min', driver: 'KL-55-AB-1904' },
    { id: 'station', label: `${place} Market -> Main Highway`, distance: 7.0, eta: '4 min', driver: 'KL-55-EF-7732' },
  ]
}

export async function detectLiveLocation() {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return DEFAULT_LOCATION
  }

  try {
    const position = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 6000,
        maximumAge: 120000,
      })
    })

    const lat = Number(position.coords.latitude.toFixed(5))
    const lng = Number(position.coords.longitude.toFixed(5))

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
        { headers: { Accept: 'application/json' } }
      )
      if (res.ok) {
        const data = await res.json()
        const addr = data.address || {}
        const city =
          addr.town ||
          addr.city ||
          addr.village ||
          addr.suburb ||
          addr.municipality ||
          addr.county ||
          DEFAULT_LOCATION.city
        const region = addr.state || ''
        return {
          city,
          label: region ? `${city}, ${region}` : city,
          lat,
          lng,
          isLive: true,
        }
      }
    } catch {
      // Reverse geocoding unavailable; keep live coordinates with fallback name
    }

    return {
      city: `${lat.toFixed(2)}, ${lng.toFixed(2)}`,
      label: `Live GPS (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
      lat,
      lng,
      isLive: true,
    }
  } catch {
    return DEFAULT_LOCATION
  }
}
