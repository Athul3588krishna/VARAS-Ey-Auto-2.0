// Mongoose schema models prepared for MongoDB production migration
const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true, unique: true },
  role: { type: String, enum: ["passenger", "driver", "admin"], default: "passenger" },
  passwordHash: { type: String, required: true },
  salt: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const RideSchema = new mongoose.Schema({
  passengerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  driverId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  pickup: { lat: Number, lng: Number, address: String },
  dropoff: { lat: Number, lng: Number, address: String },
  fare: Number,
  platformCommission: Number,
  driverEarnings: Number,
  otp: String,
  status: { type: String, enum: ["requested", "accepted", "in_progress", "completed", "cancelled"], default: "requested" },
  createdAt: { type: Date, default: Date.now }
});

const DriverSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  name: { type: String, required: true },
  mobile: { type: String, required: true },
  auto: { type: String, default: "Pending vehicle details" },
  area: { type: String, default: "Unassigned" },
  status: { type: String, enum: ["Online", "Offline"], default: "Offline" },
  verified: { type: Boolean, default: false },
  rating: { type: Number, default: 0 },
  earnings: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

const ComplaintSchema = new mongoose.Schema({
  title: { type: String, required: true },
  owner: { type: String, default: "Passenger" },
  priority: { type: String, enum: ["Low", "Medium", "High"], default: "Medium" },
  status: { type: String, enum: ["Open", "In Review", "Resolved"], default: "Open" },
  createdAt: { type: Date, default: Date.now }
});

const EventSchema = new mongoose.Schema({
  type: { type: String, required: true },
  payload: { type: mongoose.Schema.Types.Mixed },
  createdAt: { type: Date, default: Date.now }
});

module.exports = { UserSchema, RideSchema, DriverSchema, ComplaintSchema, EventSchema };
