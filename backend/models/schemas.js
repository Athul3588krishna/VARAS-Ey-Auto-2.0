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

module.exports = { UserSchema, RideSchema };
