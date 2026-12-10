const assert = require('assert')
const fs = require('fs')
const os = require('os')
const path = require('path')

// Isolate test persistence in a temp file before loading database/controllers
const tempDataFile = path.join(os.tmpdir(), `varas-test-${Date.now()}.json`)
process.env.DATA_FILE = tempDataFile

const { isValidCoordinate, isValidPhone } = require('../utils/validator')
const rateLimiter = require('../middleware/rateLimiter')
const authController = require('../controllers/authController')
const rideController = require('../controllers/rideController')
const adminController = require('../controllers/adminController')
const sosController = require('../controllers/sosController')
const { db } = require('../connect/database')

function cleanup() {
  if (fs.existsSync(tempDataFile)) {
    fs.unlinkSync(tempDataFile)
  }
}

try {
  // 1. Validator tests
  assert.strictEqual(isValidPhone('+919876543210'), true, 'Valid E.164 phone should pass')
  assert.strictEqual(isValidPhone('98765 43210'), true, 'Phone with spaces should pass')
  assert.strictEqual(isValidPhone('12345'), false, 'Short phone should fail')
  assert.strictEqual(isValidCoordinate(10.0159, 76.3419), true, 'Valid coordinates should pass')
  assert.strictEqual(isValidCoordinate(95, 76.3419), false, 'Out-of-range latitude should fail')

  // 2. Rate limiter tests
  const limiter = rateLimiter(2, 60000)
  let nextCount = 0
  let blockedStatus = null
  const mockReq = { headers: {}, socket: { remoteAddress: '127.0.0.1' } }
  const mockRes = {
    writeHead(status) {
      blockedStatus = status
    },
    end() {},
  }
  limiter(mockReq, mockRes, () => { nextCount += 1 })
  limiter(mockReq, mockRes, () => { nextCount += 1 })
  limiter(mockReq, mockRes, () => { nextCount += 1 })
  assert.strictEqual(nextCount, 2, 'Rate limiter should allow up to limit requests')
  assert.strictEqual(blockedStatus, 429, 'Rate limiter should return 429 when limit exceeded')

  // 3. Auth tests
  authController.seedAdmin()
  assert.ok(db.users.some((u) => u.id === 'U-ADMIN'), 'Admin user should be seeded')

  assert.throws(
    () => authController.register({ name: 'Bad', role: 'Passenger', mobile: '123', password: 'secret' }),
    (err) => err.status === 400 && /Invalid mobile number/i.test(err.message),
    'Invalid mobile number should be rejected with 400'
  )

  const passengerAuth = authController.register({
    name: 'Test Passenger',
    role: 'Passenger',
    mobile: '+919876500001',
    password: 'password123',
  })
  assert.ok(passengerAuth.token, 'Passenger registration should return JWT token')

  const driverAuth = authController.register({
    name: 'Test Driver',
    role: 'Driver',
    mobile: '+919876500002',
    password: 'password123',
    auto: 'KL-55-AB-1234',
    area: 'Valanchery Stand',
  })
  assert.ok(driverAuth.token, 'Driver registration should return JWT token')

  const driverRecord = db.drivers.find((d) => d.userId === driverAuth.user.id)
  assert.ok(driverRecord, 'Driver profile should be created')
  driverRecord.status = 'Online'
  driverRecord.verified = true

  const loginRes = authController.login({ identifier: '+919876500001', password: 'password123' })
  assert.strictEqual(loginRes.user.id, passengerAuth.user.id, 'Login should return matching user')

  assert.throws(
    () => authController.login({ identifier: '+919876500001', password: 'wrong' }),
    (err) => err.status === 401,
    'Invalid password should fail with 401'
  )

  // 4. Ride lifecycle, OTP verification & 15% commission ledger tests
  const ride = rideController.createRide(
    { pickup: 'Valanchery Stand', destination: 'Kuttippuram', distance: 10 },
    passengerAuth.user
  )
  assert.strictEqual(ride.status, 'Accepted', 'Ride should be accepted by online verified driver')
  assert.strictEqual(ride.otp.length, 4, 'Ride should have 4-digit OTP')

  assert.throws(
    () => rideController.updateRide(ride.id, { status: 'On trip', otp: '0000' }, driverAuth.user),
    (err) => err.status === 400 && /Invalid Ride OTP/i.test(err.message),
    'Wrong OTP should fail when starting trip'
  )

  const startedRide = rideController.updateRide(
    ride.id,
    { status: 'On trip', otp: ride.otp },
    driverAuth.user
  )
  assert.strictEqual(startedRide.status, 'On trip', 'Matching OTP should start trip')

  const completedRide = rideController.updateRide(
    ride.id,
    { status: 'Completed' },
    driverAuth.user
  )
  assert.strictEqual(completedRide.status, 'Completed', 'Ride should complete')
  assert.strictEqual(
    driverRecord.earnings,
    Math.round(ride.fare * 0.85),
    'Driver earnings should be 85% of gross fare'
  )

  // 5. Analytics & SOS tests
  const analytics = adminController.getAnalytics()
  assert.strictEqual(analytics.monthlyRevenue, ride.fare, 'Analytics revenue should match completed ride fare')
  assert.strictEqual(analytics.platformCommission, Math.round(ride.fare * 0.15), 'Commission should be 15%')

  const sos = sosController.raiseSos({ rideId: ride.id, location: 'Valanchery Stand' })
  assert.strictEqual(sos.policeStatus, 'Notified', 'SOS should mark police as Notified')

  console.log('All API integration tests passed!')
} finally {
  cleanup()
}
