import rateLimit from 'express-rate-limit';

const make = (windowMs, limit) => rateLimit({
  windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many requests. Please slow down.' } },
});
export const globalLimiter = make(60_000, 120);
export const authLimiter = make(15 * 60_000, 30);
