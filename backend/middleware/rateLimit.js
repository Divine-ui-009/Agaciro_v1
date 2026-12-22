function createRateLimit({ windowMs, limit, message }) {
    const buckets = new Map();
    return (req, res, next) => {
        const key = `${req.ip || req.socket.remoteAddress || 'unknown'}:${req.path}`;
        const now = Date.now();
        let bucket = buckets.get(key);
        if (!bucket || bucket.resetAt <= now) {
            if (!bucket && buckets.size >= 10000) buckets.delete(buckets.keys().next().value);
            bucket = { count: 0, resetAt: now + windowMs };
            buckets.set(key, bucket);
        }
        bucket.count += 1;
        res.set('RateLimit-Limit', String(limit));
        res.set('RateLimit-Remaining', String(Math.max(0, limit - bucket.count)));
        res.set('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));
        if (bucket.count > limit) return res.status(429).json({ message });
        next();
    };
}

exports.authRateLimit = createRateLimit({ windowMs: 15 * 60 * 1000, limit: 10, message: 'Too many attempts. Wait 15 minutes and try again.' });
exports.registrationRateLimit = createRateLimit({ windowMs: 60 * 60 * 1000, limit: 8, message: 'Too many accounts created from this connection. Try again later.' });
exports.passwordResetRateLimit = createRateLimit({ windowMs: 60 * 60 * 1000, limit: 5, message: 'Too many password reset requests. Try again later.' });
