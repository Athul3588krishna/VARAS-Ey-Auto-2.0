// Input validation helper for geographical coordinates and phone numbers
function isValidCoordinate(lat, lng) {
  const isLat = typeof lat === "number" && lat >= -90 && lat <= 90;
  const isLng = typeof lng === "number" && lng >= -180 && lng <= 180;
  return isLat && isLng;
}

function isValidPhone(phone) {
  if (typeof phone !== "string") return false;
  const normalized = phone.trim().replace(/[\s-]/g, "");
  return /^\+?[0-9]{10,13}$/.test(normalized);
}

module.exports = { isValidCoordinate, isValidPhone };
