const { db, saveDb } = require('../connect/database')
const { estimateFare } = require('../utils/fareCalculator')
const { pick } = require('../utils/object')
const { isValidCoordinate } = require('../utils/validator')
const { publish } = require('./eventController')

const VALID_TRANSITIONS = {
  Searching: ['Accepted', 'Cancelled'],
  Accepted: ['On trip', 'Cancelled'],
  'On trip': ['Completed'],
  Completed: [],
  Cancelled: [],
}

function listRides(user) {
  return db.rides.filter((ride) => canReadRide(ride, user)).map((ride) => sanitizeRide(ride, user))
}

function createRide(body, user) {
  const required = ['pickup', 'destination']
  const missing = required.find((field) => !body[field])
  if (missing) throw Object.assign(new Error(`${missing} is required`), { status: 400 })

  const distance = Number(body.distance || 1)
  if (!Number.isFinite(distance) || distance <= 0) {
    throw Object.assign(new Error('distance must be a positive number'), { status: 400 })
  }

  const validPickupCoords =
    body.pickupCoords && isValidCoordinate(Number(body.pickupCoords.lat), Number(body.pickupCoords.lng))
      ? { lat: Number(body.pickupCoords.lat), lng: Number(body.pickupCoords.lng) }
      : null
  const validDestCoords =
    body.destinationCoords && isValidCoordinate(Number(body.destinationCoords.lat), Number(body.destinationCoords.lng))
      ? { lat: Number(body.destinationCoords.lat), lng: Number(body.destinationCoords.lng) }
      : null

  const peak = Boolean(body.peak)
  const ride = {
    id: `VR-${2050 + db.rides.length}`,
    passengerId: user.id,
    passenger: body.passenger || user.name || 'Passenger',
    pickup: body.pickup,
    destination: body.destination,
    ...(validPickupCoords ? { pickupCoords: validPickupCoords } : {}),
    ...(validDestCoords ? { destinationCoords: validDestCoords } : {}),
    driverId: null,
    rejectedBy: [],
    fare: estimateFare(distance, peak),
    distance,
    status: 'Searching',
    otp: Math.floor(1000 + Math.random() * 9000).toString(),
    rating: 0,
    createdAt: new Date().toISOString(),
  }

  db.rides.unshift(ride)
  saveDb()
  publish('ride:requested', ride)
  return sanitizeRide(ride, user)
}

function updateRide(id, body, user) {
  const ride = db.rides.find((item) => item.id === id)
  if (!ride) throw Object.assign(new Error('Ride not found'), { status: 404 })
  if (!canUpdateRide(ride, user)) throw Object.assign(new Error('Ride access denied'), { status: 403 })

  const allowedFields =
    user.role === 'Passenger'
      ? ['status', 'rating', 'feedback']
      : ['status', 'driverId', 'rating', 'feedback']
  const updates = pick(body, allowedFields)

  if (user.role === 'Passenger') {
    if (updates.status && updates.status !== 'Cancelled') {
      throw Object.assign(new Error('Passengers can only cancel a ride'), { status: 403 })
    }
    if ((updates.rating !== undefined || updates.feedback !== undefined) && ride.status !== 'Completed') {
      throw Object.assign(new Error('You can only rate a completed ride'), { status: 400 })
    }
  }

  if (user.role === 'Driver') {
    const driver = db.drivers.find((item) => item.userId === user.id || item.mobile === user.mobile)
    if (!driver) throw Object.assign(new Error('Driver profile not found'), { status: 404 })

    // Handle driver declining a searching ride without cancelling it for other drivers
    if (updates.status === 'Rejected') {
      if (ride.status !== 'Searching') {
        throw Object.assign(new Error('Only searching rides can be declined'), { status: 400 })
      }
      ride.rejectedBy = Array.isArray(ride.rejectedBy) ? ride.rejectedBy : []
      if (!ride.rejectedBy.includes(driver.id)) ride.rejectedBy.push(driver.id)
      saveDb()
      publish('ride:updated', ride)
      return sanitizeRide(ride, user)
    }

    if (updates.status === 'Accepted') {
      if (!driver.verified) {
        throw Object.assign(new Error('Driver must be verified by Admin before accepting rides'), { status: 403 })
      }
      if (driver.status !== 'Online') {
        throw Object.assign(new Error('Go Online before accepting ride requests'), { status: 400 })
      }
      if (ride.driverId && ride.driverId !== driver.id) {
        throw Object.assign(new Error('Ride already accepted by another driver'), { status: 409 })
      }
      const busyOnAnotherRide = db.rides.some(
        (r) => r.id !== ride.id && r.driverId === driver.id && (r.status === 'Accepted' || r.status === 'On trip')
      )
      if (busyOnAnotherRide) {
        throw Object.assign(new Error('Complete your active ride before accepting another'), { status: 409 })
      }
      updates.driverId = driver.id
    }
  }

  if (updates.status && updates.status !== ride.status) {
    const allowedNext = VALID_TRANSITIONS[ride.status] || []
    if (!allowedNext.includes(updates.status)) {
      throw Object.assign(
        new Error(`Invalid ride status transition from ${ride.status} to ${updates.status}`),
        { status: 400 }
      )
    }
  }

  if (updates.status === 'On trip' && user.role === 'Driver') {
    if (String(body.otp || '').trim() !== ride.otp) {
      throw Object.assign(new Error('Invalid Ride OTP'), { status: 400 })
    }
  }

  if (updates.status === 'Completed' && ride.status !== 'Completed' && ride.driverId) {
    const driver = db.drivers.find((d) => d.id === ride.driverId)
    if (driver) {
      const netEarnings = Math.round(ride.fare * 0.85) // 85% goes to driver, 15% platform commission
      driver.earnings = (driver.earnings || 0) + netEarnings
    }
  }

  if (updates.rating && updates.rating !== ride.rating && ride.driverId) {
    const driver = db.drivers.find((d) => d.id === ride.driverId)
    if (driver) {
      const driverRides = db.rides.filter((r) => r.driverId === driver.id && r.id !== ride.id)
      const allRatings = driverRides.map((r) => r.rating).filter((r) => r > 0)
      allRatings.push(updates.rating)
      const avgRating = allRatings.reduce((sum, r) => sum + r, 0) / allRatings.length
      driver.rating = Number(avgRating.toFixed(1))
    }
  }

  Object.assign(ride, updates)
  saveDb()
  publish('ride:updated', ride)
  return sanitizeRide(ride, user)
}

function hydrateRide(ride) {
  return {
    ...ride,
    driver: db.drivers.find((driver) => driver.id === ride.driverId) || null,
  }
}

function sanitizeRide(ride, user) {
  const hydrated = hydrateRide(ride)
  if (user && user.role === 'Driver' && (ride.status === 'Searching' || ride.status === 'Accepted')) {
    const { otp, ...sanitized } = hydrated
    void otp
    return sanitized
  }
  return hydrated
}

function canReadRide(ride, user) {
  if (user.role === 'Admin') return true
  if (user.role === 'Passenger') return ride.passengerId === user.id || (!ride.passengerId && ride.passenger === user.name)
  if (user.role === 'Driver') {
    const driver = db.drivers.find((item) => item.userId === user.id || item.mobile === user.mobile)
    if (!driver) return false
    if (ride.driverId === driver.id) return true
    const rejected = Array.isArray(ride.rejectedBy) && ride.rejectedBy.includes(driver.id)
    return !ride.driverId && ride.status === 'Searching' && driver.verified && driver.status === 'Online' && !rejected
  }
  return false
}

function canUpdateRide(ride, user) {
  if (user.role === 'Admin') return true
  if (user.role === 'Passenger') return ride.passengerId === user.id
  if (user.role === 'Driver') {
    const driver = db.drivers.find((item) => item.userId === user.id || item.mobile === user.mobile)
    return driver ? ride.driverId === driver.id || (!ride.driverId && ride.status === 'Searching') : false
  }
  return false
}

module.exports = {
  createRide,
  listRides,
  updateRide,
}
