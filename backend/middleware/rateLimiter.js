/**
 * In-memory sliding-window rate limiter middleware.
 */

function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 300, message } = {}) {
  const hits = new Map();

  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of hits.entries()) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) hits.delete(key);
      else hits.set(key, fresh);
    }
  }, Math.min(windowMs, 5 * 60 * 1000));

  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return function rateLimitMiddleware(req, res, next) {
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;
    const recent = (hits.get(key) || []).filter((t) => t > cutoff);

    if (recent.length >= max) {
      return res.status(429).json({
        success: false,
        message: message || 'অতিরিক্ত অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
      });
    }

    recent.push(now);
    hits.set(key, recent);
    next();
  };
}

const apiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 300
});

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 60
});

module.exports = {
  createRateLimiter,
  apiLimiter,
  authLimiter
};
