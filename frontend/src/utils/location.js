export const DEFAULT_LOCATION = {
  city: 'Valanchery',
  label: 'Valanchery, Kerala',
  lat: 10.8856,
  lng: 76.0736,
  isLive: false,
}

export function buildLocalRoutes(city = DEFAULT_LOCATION.city, baseLat = DEFAULT_LOCATION.lat, baseLng = DEFAULT_LOCATION.lng) {
  const place = city || DEFAULT_LOCATION.city
  const lat = Number(baseLat) || DEFAULT_LOCATION.lat
  const lng = Number(baseLng) || DEFAULT_LOCATION.lng
  return [
    {
      id: 'stand',
      label: `${place} Bus Stand -> ${place} Junction`,
      distance: 3.5,
      eta: '2 min',
      driver: 'KL-55-CD-4821',
      from: { lat, lng },
      to: { lat: Number((lat + 0.018).toFixed(5)), lng: Number((lng + 0.022).toFixed(5)) },
    },
    {
      id: 'hospital',
      label: `${place} Town -> Bypass Road`,
      distance: 5.5,
      eta: '3 min',
      driver: 'KL-55-AB-1904',
      from: { lat: Number((lat - 0.012).toFixed(5)), lng: Number((lng + 0.008).toFixed(5)) },
      to: { lat: Number((lat + 0.025).toFixed(5)), lng: Number((lng - 0.024).toFixed(5)) },
    },
    {
      id: 'station',
      label: `${place} Market -> Main Highway`,
      distance: 7.0,
      eta: '4 min',
      driver: 'KL-55-EF-7732',
      from: { lat: Number((lat + 0.008).toFixed(5)), lng: Number((lng - 0.018).toFixed(5)) },
      to: { lat: Number((lat - 0.032).toFixed(5)), lng: Number((lng + 0.028).toFixed(5)) },
    },
  ]
}

export async function resolveCoordinates(lat, lng) {
  const fixedLat = Number(Number(lat).toFixed(5))
  const fixedLng = Number(Number(lng).toFixed(5))

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${fixedLat}&lon=${fixedLng}`,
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
        lat: fixedLat,
        lng: fixedLng,
        isLive: true,
      }
    }
  } catch {
    // Reverse geocoding unavailable; keep live coordinates
  }

  return {
    city: `${fixedLat.toFixed(2)}, ${fixedLng.toFixed(2)}`,
    label: `Live GPS (${fixedLat.toFixed(3)}, ${fixedLng.toFixed(3)})`,
    lat: fixedLat,
    lng: fixedLng,
    isLive: true,
  }
}

async function detectIpLocation() {
  try {
    const res = await fetch('https://ipwho.is/', { headers: { Accept: 'application/json' } })
    if (res.ok) {
      const data = await res.json()
      if (data.success && data.city) {
        return {
          city: data.city,
          label: data.region ? `${data.city}, ${data.region}` : data.city,
          lat: Number(data.latitude || DEFAULT_LOCATION.lat),
          lng: Number(data.longitude || DEFAULT_LOCATION.lng),
          isLive: true,
        }
      }
    }
  } catch {
    // Ignore IP fallback errors
  }
  return DEFAULT_LOCATION
}

export async function detectLiveLocation() {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return detectIpLocation()
  }

  try {
    const position = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 6000,
        maximumAge: 0,
      })
    })
    return resolveCoordinates(position.coords.latitude, position.coords.longitude)
  } catch {
    return detectIpLocation()
  }
}

export function watchLiveLocation(onUpdate) {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return () => {}
  }

  let lastKey = ''
  const watchId = navigator.geolocation.watchPosition(
    async (position) => {
      const key = `${position.coords.latitude.toFixed(3)},${position.coords.longitude.toFixed(3)}`
      if (key === lastKey) return
      lastKey = key
      const resolved = await resolveCoordinates(position.coords.latitude, position.coords.longitude)
      onUpdate(resolved)
    },
    () => {
      // Errors handled by initial detectLiveLocation fallback
    },
    { enableHighAccuracy: true, maximumAge: 15000, timeout: 10000 }
  )

  return () => navigator.geolocation.clearWatch(watchId)
}

export async function searchPlaces(query, nearLat = DEFAULT_LOCATION.lat, nearLng = DEFAULT_LOCATION.lng) {
  const trimmed = String(query || '').trim()
  if (trimmed.length < 2) return []

  try {
    const res = await fetch(
      `/api/places/search?q=${encodeURIComponent(trimmed)}&lat=${Number(nearLat)}&lng=${Number(nearLng)}`,
      { headers: { Accept: 'application/json' } }
    )
    if (res.ok) {
      const cached = await res.json()
      if (Array.isArray(cached) && cached.length > 0) return cached
    }
  } catch {
    // Fall back to direct Nominatim if local proxy fails
  }

  try {
    const delta = 0.65
    const viewbox = `${nearLng - delta},${nearLat + delta},${nearLng + delta},${nearLat - delta}`
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(trimmed)}&countrycodes=in&limit=5&addressdetails=1&viewbox=${viewbox}`
    const res = await fetch(url, { headers: { Accept: 'application/json' } })
    if (!res.ok) return []

    const data = await res.json()
    return (Array.isArray(data) ? data : []).map((item) => {
      const shortName = item.name || item.display_name.split(',')[0]
      const area = item.address?.town || item.address?.city || item.address?.village || item.address?.county || ''
      return {
        id: String(item.place_id),
        name: area && !shortName.toLowerCase().includes(area.toLowerCase()) ? `${shortName}, ${area}` : shortName,
        fullName: item.display_name,
        lat: Number(item.lat),
        lng: Number(item.lon),
      }
    })
  } catch {
    return []
  }
}

export async function fetchRoadRoute(from, to) {
  const fallbackDistance = calculateRoadDistanceKm(from, to)
  if (!from || !to) return null

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`
    const res = await fetch(url)
    if (res.ok) {
      const data = await res.json()
      const route = data.routes?.[0]
      if (route) {
        return {
          distanceKm: Math.max(1, Number((route.distance / 1000).toFixed(1))),
          durationMin: Math.max(1, Math.round(route.duration / 60)),
          coordinates: (route.geometry?.coordinates || []).map(([lng, lat]) => [lat, lng]),
          isRoadRoute: true,
        }
      }
    }
  } catch {
    // Fall back to Haversine road estimate
  }

  return {
    distanceKm: fallbackDistance || 1,
    durationMin: Math.max(2, Math.round((fallbackDistance || 1) * 3)),
    coordinates: [
      [Number(from.lat), Number(from.lng)],
      [Number(to.lat), Number(to.lng)],
    ],
    isRoadRoute: false,
  }
}

export function calculateRoadDistanceKm(from, to) {
  if (!from || !to) return null
  const lat1 = Number(from.lat)
  const lng1 = Number(from.lng)
  const lat2 = Number(to.lat)
  const lng2 = Number(to.lng)
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return null

  const toRad = (deg) => (deg * Math.PI) / 180
  const earthRadiusKm = 6371
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  const straightKm = earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  const roadKm = Math.max(1, Number((straightKm * 1.25).toFixed(1)))
  return roadKm
}
