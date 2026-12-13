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
