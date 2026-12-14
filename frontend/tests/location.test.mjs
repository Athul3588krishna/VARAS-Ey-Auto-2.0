import assert from 'node:assert'
import { buildLocalRoutes, calculateRoadDistanceKm, DEFAULT_LOCATION } from '../src/utils/location.js'

const routes = buildLocalRoutes('Valanchery')
assert.strictEqual(routes.length, 3, 'Should build 3 local sample routes')
assert.ok(routes[0].label.includes('Valanchery'), 'Routes should include city name')
assert.ok(routes[0].driver.startsWith('KL-55'), 'Routes should use KL-55 auto format')

const dist = calculateRoadDistanceKm(
  { lat: 10.8856, lng: 76.0736 },
  { lat: 10.845, lng: 76.032 }
)
assert.ok(dist >= 5 && dist <= 12, `Valanchery to Kuttippuram road distance should be realistic, got ${dist}`)
assert.strictEqual(calculateRoadDistanceKm(null, DEFAULT_LOCATION), null, 'Missing origin should return null')

console.log('All frontend location unit tests passed!')
