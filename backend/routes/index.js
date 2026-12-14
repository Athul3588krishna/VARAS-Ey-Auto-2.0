const { authenticate } = require('../middleware/auth')
const rateLimiter = require('../middleware/rateLimiter')
const { send } = require('../utils/http')
const handleAdminRoutes = require('./adminRoutes')
const handleAuthRoutes = require('./authRoutes')
const handleDriverRoutes = require('./driverRoutes')
const handleEventRoutes = require('./eventRoutes')
const handleRideRoutes = require('./rideRoutes')
const handleSupportRoutes = require('./supportRoutes')

const apiLimiter = rateLimiter(120, 60000)
const placeCache = new Map()

async function handlePlaceSearch(res, url) {
  const query = String(url.searchParams.get('q') || '').trim()
  if (query.length < 2) return send(res, 200, [])

  const lat = Number(url.searchParams.get('lat') || 10.8856)
  const lng = Number(url.searchParams.get('lng') || 76.0736)
  const cacheKey = `${query.toLowerCase()}:${lat.toFixed(2)}:${lng.toFixed(2)}`
  const cached = placeCache.get(cacheKey)
  if (cached && Date.now() - cached.ts < 10 * 60 * 1000) {
    return send(res, 200, cached.results)
  }

  try {
    const delta = 0.65
    const viewbox = `${lng - delta},${lat + delta},${lng + delta},${lat - delta}`
    const target = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}&countrycodes=in&limit=5&addressdetails=1&viewbox=${viewbox}`
    const response = await fetch(target, {
      headers: { Accept: 'application/json', 'User-Agent': 'VARAS-Ey-Auto-2.0/1.0' },
    })
    if (!response.ok) return send(res, 200, [])
    const data = await response.json()
    const results = (Array.isArray(data) ? data : []).map((item) => {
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
    placeCache.set(cacheKey, { ts: Date.now(), results })
    return send(res, 200, results)
  } catch {
    return send(res, 200, [])
  }
}

async function handleApiRoutes(req, res, url) {
  if (req.method !== 'GET') {
    let allowed = false
    apiLimiter(req, res, () => {
      allowed = true
    })
    if (!allowed) return
  }

  if (req.method === 'GET' && url.pathname === '/api/health') {
    return send(res, 200, { status: 'ok', service: 'VARAS 2.0 API' })
  }

  if (req.method === 'GET' && url.pathname === '/api/places/search') {
    return handlePlaceSearch(res, url)
  }

  const publicResponse = await handleAuthRoutes(req, res, url)
  if (publicResponse !== false) return publicResponse

  const user = authenticate(req)
  const routeHandlers = [
    (request, response, requestUrl) => handleRideRoutes(request, response, requestUrl, user),
    (request, response, requestUrl) => handleSupportRoutes(request, response, requestUrl, user),
    (request, response, requestUrl) => handleDriverRoutes(request, response, requestUrl, user),
    (request, response, requestUrl) => handleAdminRoutes(request, response, requestUrl, user),
    handleEventRoutes,
  ]

  for (const handleRoute of routeHandlers) {
    const handled = await handleRoute(req, res, url)
    if (handled !== false) return handled
  }

  return send(res, 404, { error: 'Route not found' })
}

module.exports = {
  handleApiRoutes,
}
