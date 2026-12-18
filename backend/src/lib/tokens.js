import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { query } from '../db.js';

export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

export function signAccessToken(user) {
  return jwt.sign({ sub: user.id, role: user.global_role }, config.jwtSecret, { expiresIn: config.accessTtlSec });
}
export function verifyAccessToken(token) {
  return jwt.verify(token, config.jwtSecret);
}

/** Creates a session and returns an opaque refresh token (only its hash is stored). */
export async function createSession(client, user, req) {
  const refresh = crypto.randomBytes(48).toString('base64url');
  const expires = new Date(Date.now() + config.refreshTtlDays * 86400000);
  await (client || { query }).query(
    `INSERT INTO sessions(user_id, refresh_token_hash, user_agent, ip, expires_at) VALUES ($1,$2,$3,$4,$5)`,
    [user.id, sha256(refresh), (req.get('user-agent') || '').slice(0, 250), req.ip, expires],
  );
  return refresh;
}

export const publicUser = (u) => ({
  id: u.id, email: u.email, phone: u.phone, fullName: u.full_name, role: u.global_role,
  emailVerified: !!u.email_verified_at, photoUrl: u.photo_url,
});
