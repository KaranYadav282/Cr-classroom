import 'dotenv/config';

const env = process.env;
const required = ['DATABASE_URL', 'JWT_SECRET', 'OTP_PEPPER'];
for (const k of required) {
  if (!env[k]) {
    console.error(`Missing required environment variable: ${k}`);
    process.exit(1);
  }
}

export const config = {
  env: env.NODE_ENV || 'development',
  port: Number(env.PORT || 10000),
  databaseUrl: env.DATABASE_URL,
  jwtSecret: env.JWT_SECRET,
  otpPepper: env.OTP_PEPPER,
  cronSecret: env.CRON_SECRET || '',
  corsOrigins: (env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
  creatorEmail: (env.CREATOR_EMAIL || '').toLowerCase(),
  accessTtlSec: 15 * 60,
  refreshTtlDays: 30,
  otpTtlMin: 10,
  otpMaxAttempts: 5,
  otpResendCooldownSec: 60,
  mail: {
    provider: env.MAIL_PROVIDER || 'console',
    fromName: env.MAIL_FROM_NAME || 'CR Classroom',
    appsScriptUrl: env.APPS_SCRIPT_URL || '',
    appsScriptSecret: env.APPS_SCRIPT_SECRET || '',
    brevoApiKey: env.BREVO_API_KEY || '',
    brevoSender: env.BREVO_SENDER_EMAIL || '',
  },
  devLogOtp: env.DEV_LOG_OTP === 'true',
};
