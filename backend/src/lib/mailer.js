import { config } from '../config.js';

/**
 * Sends email over HTTPS (Render's free tier blocks SMTP ports 25/465/587).
 * Providers: apps_script (free, your own Gmail), brevo (free API tier), console (dev only).
 */
export async function sendMail({ to, subject, text, html }) {
  const { provider } = config.mail;
  if (provider === 'console') {
    console.log(`[MAIL:console] to=${to} subject=${subject}\n${text}`);
    return;
  }
  if (provider === 'apps_script') {
    const r = await fetch(config.mail.appsScriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ secret: config.mail.appsScriptSecret, to, subject, text, html, name: config.mail.fromName }),
      redirect: 'follow',
    });
    const body = await r.text();
    if (!r.ok || !body.includes('"ok":true')) throw new Error(`Apps Script mail failed: ${r.status} ${body.slice(0, 200)}`);
    return;
  }
  if (provider === 'brevo') {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': config.mail.brevoApiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender: { name: config.mail.fromName, email: config.mail.brevoSender },
        to: [{ email: to }], subject, textContent: text, htmlContent: html || undefined,
      }),
    });
    if (!r.ok) throw new Error(`Brevo mail failed: ${r.status} ${(await r.text()).slice(0, 200)}`);
    return;
  }
  throw new Error(`Unknown MAIL_PROVIDER: ${provider}`);
}

export function otpEmail(code, purpose) {
  const what = { VERIFY_EMAIL: 'verify your email', LOGIN: 'log in', RESET_PASSWORD: 'reset your password' }[purpose];
  const subject = `${code} is your CR Classroom code`;
  const text = `Use this code to ${what}: ${code}\n\nIt expires in ${config.otpTtlMin} minutes. If you did not request it, ignore this email.`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:420px"><h2>CR Classroom</h2><p>Use this code to ${what}:</p><p style="font-size:32px;letter-spacing:6px;font-weight:700">${code}</p><p style="color:#666">Expires in ${config.otpTtlMin} minutes. If you did not request this, ignore this email.</p></div>`;
  return { subject, text, html };
}
