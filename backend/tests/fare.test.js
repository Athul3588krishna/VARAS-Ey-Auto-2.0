// Automated unit test for fare estimation and 15% platform commission
const assert = require("assert");

function calculateFare(distanceKm, baseFare = 30, perKmRate = 15) {
  if (distanceKm <= 0) return baseFare;
  const grossFare = baseFare + distanceKm * perKmRate;
  const platformCommission = Math.round(grossFare * 0.15);
  const driverEarnings = grossFare - platformCommission;
  return { grossFare, platformCommission, driverEarnings };
}

// Test basic fare calculations
const result = calculateFare(10);
assert.strictEqual(result.grossFare, 180, "Gross fare for 10km should be 180");
assert.strictEqual(result.platformCommission, 27, "Platform commission should be 15% (27)");
assert.strictEqual(result.driverEarnings, 153, "Driver earnings should be 153");

console.log("All fare calculation unit tests passed!");
