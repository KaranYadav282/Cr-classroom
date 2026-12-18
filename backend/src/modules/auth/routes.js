import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query, tx } from '../../db.js';
import { config } from '../../config.js';
import { AppError, wrap } from '../../middleware/errors.js';
import { authLimiter } from '../../middleware/rateLimit.js';
import { issueOtp, checkOtp } from '../../lib/otp.js';
import { createSession, signAccessToken, sha256, publicUser } from '../../lib/tokens.js';
import { audit } from '../../lib/audit.js';
import * as S from './schemas.js';

const router = Router();
router.use(authLimiter);

// Used to keep login timing similar whether or not the email exists.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 11);

const tokensFor = async (user, req, client) => ({
  user: publicUser(user),
  accessToken: signAccessToken(user),
  expiresIn: config.accessTtlSec,
  refreshToken: await createSession(client, user, req),
});

// Swallow only the "wait before resending" error where we must not reveal account existence.
const quietIssue = async (email, purpose) => {
  try { await issueOtp(email, purpose); } catch (e) { if (!(e instanceof AppError) || e.code !== 'OTP_COOLDOWN') throw e; }
};

/** POST /auth/register  -> creates an unverified account and emails a 6-digit code */
router.post('/register', wrap(async (req, res) => {
  const b = S.registerSchema.parse(req.body);
  const hash = await bcrypt.hash(b.password, 11);
  const p = b.profile;

  await tx(async (c) => {
    const existing = (await c.query('SELECT id, email_verified_at FROM users WHERE lower(email)=$1', [b.email])).rows[0];
    if (existing?.email_verified_at) throw new AppError(409, 'EMAIL_EXISTS', 'This email is already registered. Please log in.');
    let userId;
    if (existing) { // unverified earlier attempt: let them start over
      userId = existing.id;
      await c.query('UPDATE users SET password_hash=$2, full_name=$3, phone=$4, updated_at=now() WHERE id=$1', [userId, hash, b.fullName, b.phone || null]);
    } else {
      try {
        userId = (await c.query('INSERT INTO users(email, password_hash, full_name, phone) VALUES ($1,$2,$3,$4) RETURNING id',
          [b.email, hash, b.fullName, b.phone || null])).rows[0].id;
      } catch (e) {
        if (e.code === '23505') throw new AppError(409, 'PHONE_EXISTS', 'This mobile number is already used by another account.');
        throw e;
      }
    }
    // Everyone starts with a student profile; teacher status is a request that the Creator must approve.
    await c.query(
      `INSERT INTO student_profiles(user_id, college_name, department_name, course, semester, section, roll_number, academic_year)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (user_id) DO UPDATE SET college_name=$2, department_name=$3, course=$4, semester=$5, section=$6, roll_number=$7, academic_year=$8`,
      [userId, p.collegeName, p.departmentName, p.course, p.semester, p.section, p.rollNumber, p.academicYear]);
    if (b.role === 'TEACHER') {
      await c.query(`INSERT INTO teacher_profiles(user_id, college_name, department_name, employee_id) VALUES ($1,$2,$3,$4)
                     ON CONFLICT (user_id) DO UPDATE SET college_name=$2, department_name=$3, employee_id=$4`,
        [userId, p.collegeName, p.departmentName, p.employeeId]);
      const pending = await c.query(`SELECT 1 FROM role_requests WHERE user_id=$1 AND requested_role='TEACHER' AND status='PENDING'`, [userId]);
      if (!pending.rowCount) await c.query(`INSERT INTO role_requests(user_id, requested_role, note) VALUES ($1,'TEACHER',$2)`, [userId, p.employeeId ? `Employee ID: ${p.employeeId}` : null]);
    }
  });

  try { await issueOtp(b.email, 'VERIFY_EMAIL'); }
  catch (e) {
    if (e instanceof AppError) throw e;
    console.error('OTP email failed:', e.message);
    throw new AppError(502, 'EMAIL_FAILED', 'Account created but we could not send the email. Tap "Resend code" in a minute.');
  }
  res.status(201).json({ message: 'Verification code sent to your email.', email: b.email });
}));

/** POST /auth/verify-email -> marks verified and logs the user in */
router.post('/verify-email', wrap(async (req, res) => {
  const { email, code } = S.verifyEmailSchema.parse(req.body);
  const u0 = (await query('SELECT id FROM users WHERE lower(email)=$1', [email])).rows[0];
  if (!u0) throw new AppError(400, 'OTP_INVALID', 'Incorrect code.');
  await checkOtp(email, 'VERIFY_EMAIL', code);
  const isCreator = config.creatorEmail && email === config.creatorEmail;
  const user = (await query(
    `UPDATE users SET email_verified_at = COALESCE(email_verified_at, now()),
       global_role = CASE WHEN $2 THEN 'SUPER_ADMIN' ELSE global_role END, updated_at=now()
     WHERE id=$1 RETURNING *`, [u0.id, !!isCreator])).rows[0];
  await audit({ actorId: user.id, action: 'EMAIL_VERIFIED', entityType: 'user', entityId: user.id, ip: req.ip });
  res.json(await tokensFor(user, req));
}));

/** POST /auth/resend-otp */
router.post('/resend-otp', wrap(async (req, res) => {
  const { email, purpose } = S.resendSchema.parse(req.body);
  const u = (await query('SELECT email_verified_at FROM users WHERE lower(email)=$1', [email])).rows[0];
  const allowed = u && (purpose === 'VERIFY_EMAIL' ? !u.email_verified_at : !!u.email_verified_at);
  if (allowed) await issueOtp(email, purpose); // cooldown errors are shown: it is the user's own action
  res.json({ message: 'If the account exists, a new code has been sent.' });
}));

/** POST /auth/login (email + password) */
router.post('/login', wrap(async (req, res) => {
  const { email, password } = S.loginSchema.parse(req.body);
  const u = (await query('SELECT * FROM users WHERE lower(email)=$1', [email])).rows[0];
  const ok = await bcrypt.compare(password, u ? u.password_hash : DUMMY_HASH);
  if (!u || !ok) throw new AppError(401, 'BAD_CREDENTIALS', 'Incorrect email or password.');
  if (u.status !== 'ACTIVE') throw new AppError(403, 'SUSPENDED', 'This account is suspended. Contact support.');
  if (!u.email_verified_at) {
    await quietIssue(email, 'VERIFY_EMAIL');
    throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email. We sent you a new code.');
  }
  res.json(await tokensFor(u, req));
}));

/** POST /auth/login-otp/request and /verify (passwordless email-code login) */
router.post('/login-otp/request', wrap(async (req, res) => {
  const { email } = S.loginOtpRequestSchema.parse(req.body);
  const u = (await query('SELECT status, email_verified_at FROM users WHERE lower(email)=$1', [email])).rows[0];
  if (u && u.status === 'ACTIVE' && u.email_verified_at) await quietIssue(email, 'LOGIN');
  res.json({ message: 'If the account exists, a login code has been sent.' });
}));
router.post('/login-otp/verify', wrap(async (req, res) => {
  const { email, code } = S.loginOtpVerifySchema.parse(req.body);
  const u = (await query('SELECT * FROM users WHERE lower(email)=$1', [email])).rows[0];
  if (!u || u.status !== 'ACTIVE' || !u.email_verified_at) throw new AppError(400, 'OTP_INVALID', 'Incorrect code.');
  await checkOtp(email, 'LOGIN', code);
  res.json(await tokensFor(u, req));
}));

/** POST /auth/refresh -> rotates the refresh token; reuse of an old token revokes all sessions */
router.post('/refresh', wrap(async (req, res) => {
  const { refreshToken } = S.refreshSchema.parse(req.body);
  const s = (await query('SELECT * FROM sessions WHERE refresh_token_hash=$1', [sha256(refreshToken)])).rows[0];
  if (!s) throw new AppError(401, 'UNAUTHENTICATED', 'Please log in again.');
  if (s.revoked_at) {
    await query('UPDATE sessions SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL', [s.user_id]);
    throw new AppError(401, 'UNAUTHENTICATED', 'Session no longer valid. Please log in again.');
  }
  if (new Date(s.expires_at) < new Date()) throw new AppError(401, 'UNAUTHENTICATED', 'Session expired. Please log in again.');
  const u = (await query('SELECT * FROM users WHERE id=$1', [s.user_id])).rows[0];
  if (!u || u.status !== 'ACTIVE') throw new AppError(401, 'UNAUTHENTICATED', 'Account not available.');
  const out = await tx(async (c) => {
    await c.query('UPDATE sessions SET revoked_at=now() WHERE id=$1', [s.id]);
    return tokensFor(u, req, c);
  });
  res.json(out);
}));

/** POST /auth/logout */
router.post('/logout', wrap(async (req, res) => {
  const { refreshToken } = S.refreshSchema.parse(req.body);
  await query('UPDATE sessions SET revoked_at=now() WHERE refresh_token_hash=$1 AND revoked_at IS NULL', [sha256(refreshToken)]);
  res.json({ message: 'Logged out.' });
}));

/** POST /auth/forgot-password and /reset-password */
router.post('/forgot-password', wrap(async (req, res) => {
  const { email } = S.forgotSchema.parse(req.body);
  const u = (await query('SELECT status, email_verified_at FROM users WHERE lower(email)=$1', [email])).rows[0];
  if (u && u.status === 'ACTIVE' && u.email_verified_at) await quietIssue(email, 'RESET_PASSWORD');
  res.json({ message: 'If the account exists, a reset code has been sent.' });
}));
router.post('/reset-password', wrap(async (req, res) => {
  const { email, code, newPassword } = S.resetSchema.parse(req.body);
  const u = (await query('SELECT id FROM users WHERE lower(email)=$1', [email])).rows[0];
  if (!u) throw new AppError(400, 'OTP_INVALID', 'Incorrect code.');
  await checkOtp(email, 'RESET_PASSWORD', code);
  const hash = await bcrypt.hash(newPassword, 11);
  await tx(async (c) => {
    await c.query('UPDATE users SET password_hash=$2, updated_at=now() WHERE id=$1', [u.id, hash]);
    await c.query('UPDATE sessions SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL', [u.id]); // log out everywhere
  });
  await audit({ actorId: u.id, action: 'PASSWORD_RESET', entityType: 'user', entityId: u.id, ip: req.ip });
  res.json({ message: 'Password updated. Please log in.' });
}));

export default router;
