import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { config } from './config.js';
import { query } from './db.js';
import { globalLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFound, wrap, AppError } from './middleware/errors.js';
import authRoutes from './modules/auth/routes.js';
import userRoutes from './modules/users/routes.js';
import adminRoutes from './modules/admin/routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // Render sits behind a proxy
  app.use(helmet());
  app.use(cors({
    origin(origin, cb) {
      if (!origin || config.corsOrigins.includes(origin)) return cb(null, true);
      cb(new Error('Origin not allowed'));
    },
    credentials: false,
  }));
  app.use(express.json({ limit: '100kb' }));
  app.use(globalLimiter);

  app.get('/health', wrap(async (req, res) => {
    await query('SELECT 1');
    res.json({ status: 'ok', time: new Date().toISOString() });
  }));

  // Called every ~10 min by GitHub Actions: wakes the free server + database. Reminder jobs plug in here in Phase 6.
  app.post('/internal/tick', wrap(async (req, res) => {
    if (!config.cronSecret || req.get('x-cron-secret') !== config.cronSecret) throw new AppError(403, 'FORBIDDEN', 'Forbidden');
    await query('SELECT 1');
    await query(`DELETE FROM email_otps WHERE created_at < now() - interval '1 day'`);
    await query(`DELETE FROM sessions WHERE expires_at < now() - interval '7 days'`);
    res.json({ ok: true });
  }));

  app.use('/auth', authRoutes);
  app.use('/me', userRoutes);
  app.use('/admin', adminRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
