const mongoose = require('mongoose')

const UserSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  mobile: { type: String, required: true },
  email: { type: String, default: '' },
  role: { type: String, enum: ['Passenger', 'Driver', 'Admin'], default: 'Passenger' },
  emergencyContact: { type: String, default: '' },
  password: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
}, { strict: false })

const RideSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  passengerId: { type: String, required: true },
  passenger: { type: String, default: 'Passenger' },
  driverId: { type: String, default: null },
  pickup: { type: String, required: true },
  destination: { type: String, required: true },
  pickupCoords: { lat: Number, lng: Number },
  destinationCoords: { lat: Number, lng: Number },
  fare: { type: Number, required: true },
  distance: { type: Number, required: true },
  otp: { type: String },
  rating: { type: Number, default: 0 },
  feedback: { type: String, default: '' },
  status: { type: String, default: 'Searching' },
  createdAt: { type: String },
}, { strict: false })

const DriverSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true },
  name: { type: String, required: true },
  mobile: { type: String, required: true },
  auto: { type: String, default: 'Pending vehicle details' },
  area: { type: String, default: 'Unassigned' },
  status: { type: String, enum: ['Online', 'Offline'], default: 'Offline' },
  verified: { type: Boolean, default: false },
  rating: { type: Number, default: 0 },
  earnings: { type: Number, default: 0 },
  coords: { lat: Number, lng: Number },
}, { strict: false })

const ComplaintSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  owner: { type: String, default: 'Passenger' },
  priority: { type: String, default: 'Medium' },
  status: { type: String, default: 'Open' },
  createdBy: { type: String },
  createdAt: { type: String },
}, { strict: false })

const EventSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  type: { type: String, required: true },
  payload: { type: mongoose.Schema.Types.Mixed },
  createdAt: { type: String },
}, { strict: false })

const UserModel = mongoose.models.User || mongoose.model('User', UserSchema)
const RideModel = mongoose.models.Ride || mongoose.model('Ride', RideSchema)
const DriverModel = mongoose.models.Driver || mongoose.model('Driver', DriverSchema)
const ComplaintModel = mongoose.models.Complaint || mongoose.model('Complaint', ComplaintSchema)
const EventModel = mongoose.models.Event || mongoose.model('Event', EventSchema)

module.exports = {
  UserSchema,
  RideSchema,
  DriverSchema,
  ComplaintSchema,
  EventSchema,
  UserModel,
  RideModel,
  DriverModel,
  ComplaintModel,
  EventModel,
}
