// Automated test for ride start 4-digit OTP generation and verification
const assert = require("assert");

function generateOtp() {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

function verifyOtp(generated, provided) {
  return typeof provided === "string" && generated === provided.trim();
}

const otp = generateOtp();
assert.strictEqual(otp.length, 4, "OTP must be 4 digits");
assert.strictEqual(verifyOtp(otp, otp), true, "Matching OTP must verify");
assert.strictEqual(verifyOtp(otp, "0000"), false, "Mismatched OTP must fail");

console.log("All OTP verification tests passed!");
