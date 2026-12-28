module.exports = function rateLimit({ limit, windowMs, message }) {
  const visitors = new Map();

  return (req, res, next) => {
    const now = Date.now();
    for (const [ip, entry] of visitors) {
      if (entry.resetAt <= now) visitors.delete(ip);
    }

    const entry = visitors.get(req.ip) || { count: 0, resetAt: now + windowMs };
    entry.count += 1;
    visitors.set(req.ip, entry);

    if (entry.count > limit) {
      res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ success: false, message });
    }
    next();
  };
};
