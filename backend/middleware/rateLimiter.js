// In-memory sliding window rate limiter middleware
const requestMap = new Map();

function rateLimiter(limit = 60, windowMs = 60000) {
  return function (req, res, next) {
    const ip = req.headers?.["x-forwarded-for"] || req.socket?.remoteAddress || "localhost";
    const now = Date.now();
    const timestamps = requestMap.get(ip) || [];

    const activeTimestamps = timestamps.filter(t => now - t < windowMs);

    if (activeTimestamps.length >= limit) {
      res.writeHead(429, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Too many requests. Please try again shortly." }));
      return;
    }

    activeTimestamps.push(now);
    requestMap.set(ip, activeTimestamps);
    if (next) next();
  };
}

module.exports = rateLimiter;
