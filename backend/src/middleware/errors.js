import { ZodError } from 'zod';
import { query } from '../db.js';

export class AppError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

export const notFound = (req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: { code: 'VALIDATION', message: 'Invalid input', details: err.flatten().fieldErrors } });
  }
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }
  console.error(err);
  query(`INSERT INTO system_errors(source, message, stack, context) VALUES ('api',$1,$2,$3)`,
    [String(err.message).slice(0, 500), String(err.stack || '').slice(0, 4000), { path: req.path, method: req.method }]).catch(() => {});
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' } });
}

export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
