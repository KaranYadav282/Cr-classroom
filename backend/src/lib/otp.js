import crypto from 'node:crypto';
import { config } from '../config.js';
import { query } from '../db.js';
import { sendMail, otpEmail } from './mailer.js';
import { AppError } from '../middleware/errors.js';

const hashCode = (email, purpose, code) =>
  crypto.createHmac('sha256', config.otpPepper).update(`${email}|${purpose}|${code}`).digest('hex');

export async function issueOtp(email, purpose) {
  email = email.toLowerCase();
  const recent = await query(
    `SELECT created_at FROM email_otps WHERE lower(email)=$1 AND purpose=$2 ORDER BY created_at DESC LIMIT 1`, [email, purpose]);
  if (recent.rowCount && Date.now() - new Date(recent.rows[0].created_at).getTime() < config.otpResendCooldownSec * 1000) {
    throw new AppError(429, 'OTP_COOLDOWN', `Please wait ${config.otpResendCooldownSec} seconds before requesting another code.`);
  }
  await query(`UPDATE email_otps SET consumed_at=now() WHERE lower(email)=$1 AND purpose=$2 AND consumed_at IS NULL`, [email, purpose]);
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await query(
    `INSERT INTO email_otps(email, purpose, code_hash, expires_at) VALUES ($1,$2,$3, now() + ($4 || ' minutes')::interval)`,
    [email, purpose, hashCode(email, purpose, code), String(config.otpTtlMin)],
  );
  if (config.devLogOtp && config.env !== 'production') console.log(`[DEV OTP] ${email} ${purpose}: ${code}`);
  await sendMail({ to: email, ...otpEmail(code, purpose) });
}

/** Resolves if the code is valid (and consumes it). Throws AppError otherwise. */
export async function checkOtp(email, purpose, code) {
  email = email.toLowerCase();
  const r = await query(
    `SELECT * FROM email_otps WHERE lower(email)=$1 AND purpose=$2 AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1`, [email, purpose]);
  const row = r.rows[0];
  if (!row || new Date(row.expires_at) < new Date()) throw new AppError(400, 'OTP_INVALID', 'Code expired or not found. Request a new one.');
  if (row.attempts >= config.otpMaxAttempts) throw new AppError(429, 'OTP_LOCKED', 'Too many wrong attempts. Request a new code.');
  const ok = crypto.timingSafeEqual(Buffer.from(row.code_hash), Buffer.from(hashCode(email, purpose, code)));
  if (!ok) {
    await query(`UPDATE email_otps SET attempts = attempts + 1 WHERE id=$1`, [row.id]);
    throw new AppError(400, 'OTP_INVALID', 'Incorrect code.');
  }
  await query(`UPDATE email_otps SET consumed_at=now() WHERE id=$1`, [row.id]);
}
