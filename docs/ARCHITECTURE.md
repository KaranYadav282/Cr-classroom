# Architecture (₹0 edition)

```
 Android APK (Capacitor wrapper) ─┐
                                  ├─ HTTPS ─► Express API (Render free) ─► Neon Postgres (free)
 Website (React, GitHub Pages) ───┘                │
                                                   ├─► Email relay (Google Apps Script → Gmail)
 GitHub Actions cron (every ~10 min) ──► /internal/tick   ├─► FCM push (Phase 6, free)
                                                   └─► AI adapter (rules engine free; optional free LLM key)
```

## Why one codebase for web + Android
You cannot install tools, and I cannot run an Android build here. The website is a React app; GitHub Actions wraps the same build into an APK with **Capacitor**. Result: identical features and behaviour on both, one thing to maintain, APK built for free in the cloud. A native/Flutter app can replace the wrapper later because the REST API stays unchanged.

## Key decisions
- **API on Render free**: sleeps when idle; the keep-alive cron reduces cold starts but is best-effort (GitHub cron can be delayed). Email goes over HTTPS because Render free blocks SMTP ports.
- **DB on Neon** (not Render's free Postgres, which expires after 30 days). Schema is plain PostgreSQL → move to any host by changing `DATABASE_URL`.
- **Auth**: bcrypt password hashes, 6-digit email OTP (HMAC-hashed, 10 min, 5 attempts, 60 s resend), 15-min JWT access token, rotating refresh tokens stored hashed, reuse detection, logout-everywhere on password reset.
- **Roles are per classroom**; the only global role is `SUPER_ADMIN` (the Creator, bound to `CREATOR_EMAIL`).
- **Privileged roles**: nobody can self-select Teacher or CR. Teacher = request + Creator approval. First CR = Creator grants (Phase 3); later CR = transfer from current CR.
- **Offline (Phase 9)**: service worker + IndexedDB cache, queued writes with per-record `version` numbers; conflicts are shown, never silently overwritten.
- **AI (Phase 7)**: `AiProvider` interface. Default engine = deterministic rules + date parser (free, no key, works offline of any paid API). Optional adapter for a free-tier LLM key can be switched on by env var. Every action goes through preview → confirm → apply → audit.
- **Voice**: on-device speech-to-text (Android speech plugin / browser Web Speech API) → text → same AI pipeline.
- **Security**: helmet, CORS allow-list, rate limits, zod validation on every input, RLS enabled on all tables (blocks Supabase public API if ever used), audit log, secrets only in server env.
- **Upgrade path**: same API on a paid host, SMS OTP provider behind the same OTP service, custom domain, Play Store.

## Features that cannot be fully free
| Feature | Free substitute used |
|---|---|
| SMS mobile OTP | Email OTP (phone number stored, unverified) |
| Always-on server | Free server sleeps; first request may take ~1 min |
| Exact-minute reminders | Best-effort cron (may lag a few minutes) |
| Custom domain | `*.github.io` / `*.onrender.com` subdomains |
| Play Store listing | Direct APK from GitHub Releases |
| iOS app | Website/PWA (Apple developer fee required for iOS apps) |
| Automatic DB backups/point-in-time restore | Scheduled export to GitHub (Phase 8/9); Neon free has limited history |
| PDF storage | Google Drive links (free) first; direct upload via Supabase Storage free tier (1 GB) in Phase 4 – verify limits then |
