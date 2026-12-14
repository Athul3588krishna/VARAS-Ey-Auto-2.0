const fs = require('fs')
const mongoose = require('mongoose')
const env = require('../config/env')
const {
  UserModel,
  RideModel,
  DriverModel,
  ComplaintModel,
  EventModel,
} = require('../models/schemas')
const seedDb = require('./seed')

const db = loadDb()
let mongoReady = false

function loadDb() {
  try {
    if (!fs.existsSync(env.dataFile)) return clone(seedDb)
    const parsed = JSON.parse(fs.readFileSync(env.dataFile, 'utf8'))

    return {
      ...clone(seedDb),
      ...parsed,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      drivers: Array.isArray(parsed.drivers) ? parsed.drivers : [],
      rides: Array.isArray(parsed.rides) ? parsed.rides : [],
      complaints: Array.isArray(parsed.complaints) ? parsed.complaints : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
    }
  } catch (error) {
    console.warn(`Could not load ${env.dataFile}: ${error.message}`)
    return clone(seedDb)
  }
}

async function connectDb() {
  if (!env.mongoUri || process.env.DATA_FILE) {
    return false
  }

  try {
    await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 5000 })
    const [users, drivers, rides, complaints, events] = await Promise.all([
      UserModel.find({}, { _id: 0, __v: 0 }).lean(),
      DriverModel.find({}, { _id: 0, __v: 0 }).lean(),
      RideModel.find({}, { _id: 0, __v: 0 }).lean(),
      ComplaintModel.find({}, { _id: 0, __v: 0 }).lean(),
      EventModel.find({}, { _id: 0, __v: 0 }).lean(),
    ])

    if (users.length || drivers.length || rides.length || complaints.length || events.length) {
      db.users = users
      db.drivers = drivers
      db.rides = rides
      db.complaints = complaints
      db.events = events
    }

    mongoReady = true
    console.log('Connected to MongoDB persistence')
    return true
  } catch (error) {
    console.warn(`MongoDB unavailable, using JSON persistence: ${error.message}`)
    return false
  }
}

async function syncCollection(Model, items) {
  if (!items || !items.length) return
  const ops = items
    .filter((item) => item && item.id)
    .map((item) => ({
      updateOne: {
        filter: { id: item.id },
        update: { $set: item },
        upsert: true,
      },
    }))
  if (ops.length) {
    await Model.bulkWrite(ops, { ordered: false })
  }
}

function saveDb() {
  try {
    fs.writeFileSync(env.dataFile, JSON.stringify(db, null, 2))
  } catch (error) {
    console.warn(`Could not save ${env.dataFile}: ${error.message}`)
  }

  if (mongoReady) {
    Promise.all([
      syncCollection(UserModel, db.users),
      syncCollection(DriverModel, db.drivers),
      syncCollection(RideModel, db.rides),
      syncCollection(ComplaintModel, db.complaints),
      syncCollection(EventModel, db.events.slice(-50)),
    ]).catch((error) => {
      console.warn(`MongoDB sync warning: ${error.message}`)
    })
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

module.exports = {
  connectDb,
  db,
  saveDb,
}
