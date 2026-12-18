import { verifyAccessToken } from '../lib/tokens.js';
import { query } from '../db.js';
import { AppError } from './errors.js';

/** Requires a valid access token and an ACTIVE account. Sets req.user. */
export async function requireAuth(req, res, next) {
  try {
    const h = req.get('authorization') || '';
    if (!h.startsWith('Bearer ')) throw new AppError(401, 'UNAUTHENTICATED', 'Please log in.');
    let payload;
    try { payload = verifyAccessToken(h.slice(7)); } catch { throw new AppError(401, 'TOKEN_EXPIRED', 'Session expired.'); }
    const r = await query('SELECT * FROM users WHERE id=$1', [payload.sub]);
    const u = r.rows[0];
    if (!u || u.status !== 'ACTIVE') throw new AppError(401, 'UNAUTHENTICATED', 'Account not available.');
    req.user = u;
    next();
  } catch (e) { next(e); }
}

export const requireSuperAdmin = (req, res, next) =>
  req.user?.global_role === 'SUPER_ADMIN' ? next() : next(new AppError(403, 'FORBIDDEN', 'Creator access only.'));
