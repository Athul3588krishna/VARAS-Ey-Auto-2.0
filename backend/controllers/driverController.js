const { db, saveDb } = require('../connect/database')
const { pick } = require('../utils/object')
const { isValidCoordinate } = require('../utils/validator')
const { publish } = require('./eventController')

function listDrivers(user) {
  if (user.role === 'Admin') return db.drivers
  if (user.role === 'Driver') return db.drivers.filter((driver) => driver.userId === user.id || driver.mobile === user.mobile)
  return db.drivers
    .filter((driver) => driver.status === 'Online' && driver.verified)
    .map(({ mobile, earnings, userId, ...driver }) => driver)
}

function updateDriver(id, body, user) {
  const driver = db.drivers.find((item) => item.id === id)
  if (!driver) throw Object.assign(new Error('Driver not found'), { status: 404 })
  const ownsDriverProfile = user.role === 'Driver' && (driver.userId === user.id || driver.mobile === user.mobile)
  if (user.role !== 'Admin' && !ownsDriverProfile) {
    throw Object.assign(new Error('Driver access denied'), { status: 403 })
  }

  const allowedFields = user.role === 'Admin' ? ['status', 'verified', 'area', 'auto', 'coords'] : ['status', 'area', 'auto', 'coords']
  const updates = pick(body, allowedFields)
  if (updates.status === 'Online' && user.role !== 'Admin' && !driver.verified && !updates.verified) {
    throw Object.assign(new Error('Driver must be verified by Admin before going Online'), { status: 403 })
  }
  if (updates.coords && !isValidCoordinate(Number(updates.coords.lat), Number(updates.coords.lng))) {
    delete updates.coords
  }
  Object.assign(driver, updates)
  saveDb()
  publish('driver:updated', driver)
  return driver
}

module.exports = {
  listDrivers,
  updateDriver,
}
