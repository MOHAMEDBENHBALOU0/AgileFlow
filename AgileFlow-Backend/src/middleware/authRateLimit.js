const attempts = new Map();

function resetAuthRateLimit() {
  attempts.clear();
}

function authRateLimit({ windowMs = 60 * 1000, max = 10 } = {}) {
  return (req, res, next) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const current = attempts.get(key);
    if (!current || now - current.startedAt >= windowMs) {
      attempts.set(key, { startedAt: now, count: 1 });
      return next();
    }
    if (current.count >= max) {
      return res.status(429).json({ error: 'Too many authentication attempts. Try again later.' });
    }
    current.count += 1;
    return next();
  };
}

module.exports = { authRateLimit, resetAuthRateLimit };
