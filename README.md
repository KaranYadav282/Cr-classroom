# CR Classroom – Phase 1 + 2 package (₹0 stack)

Contents: database schema, backend API with **working authentication** (email OTP, password, sessions, password reset, teacher approval, Creator panel), a web app (also wrapped into an Android APK by GitHub), and free-hosting workflows.

> Status honesty: this code was written and syntax-checked in a chat sandbox with no internet, so it has **not been run against a live database or email service yet**. Follow the checklist at the bottom; send me any error text and I will fix it.

## Free services used (no card should be needed – verify at signup)
| Need | Service | Notes |
|---|---|---|
| Code, website hosting, APK building, scheduler | **GitHub** (public repo) | GitHub Pages + Actions |
| Database | **Neon** free Postgres | no expiry; scales to zero after idle |
| API server | **Render** free web service | sleeps after 15 min idle (~1 min wake). SMTP blocked, hence HTTPS email |
| Email OTP | **Google Apps Script** + your Gmail | `backend/email-relay.gs` |
| Push (Phase 6) | **Firebase Cloud Messaging** | free |

## Setup (everything in the browser)
1. **GitHub**: create an account → *New repository* → name e.g. `cr-classroom`, **Public**. Unzip this package on your computer, open the repo → *Add file → Upload files* → drag the **contents** of the folder in. The hidden `.github` folder must be uploaded too; if your browser skips it, use *Add file → Create new file*, type `.github/workflows/deploy-web.yml` as the name, and paste each workflow file.
2. **Neon**: sign up at neon.tech → create project → copy the **connection string** (starts with `postgresql://`).
3. **Email relay**: follow the comment at the top of `backend/email-relay.gs` (Google Apps Script). Keep the `/exec` URL and your secret.
4. **Render**: sign up → *New → Web Service* → connect your GitHub repo → Root directory `backend`, Build `npm install`, Start `npm start`, Instance type **Free**. Add the variables from `backend/.env.example` (`DATABASE_URL`, `JWT_SECRET`, `OTP_PEPPER`, `CRON_SECRET`, `CREATOR_EMAIL` = your own email, `MAIL_PROVIDER=apps_script`, `APPS_SCRIPT_URL`, `APPS_SCRIPT_SECRET`, `CORS_ORIGINS`). Generate secrets with any password generator (48+ random characters). The first start creates all tables automatically.
5. **Website**: in GitHub repo → *Settings → Pages → Source: GitHub Actions*. Then *Settings → Secrets and variables → Actions → Variables* → add `VITE_API_URL` = your Render URL. Push any change (or run *Deploy website* manually). Your site: `https://YOURNAME.github.io/cr-classroom/`. Add that origin (`https://YOURNAME.github.io`) to `CORS_ORIGINS` on Render.
6. **Keep-alive**: *Secrets* → add `API_URL` (Render URL) and `CRON_SECRET` (same as Render). The scheduler pings every ~10 min. (GitHub pauses schedules after 60 days of repo inactivity – any commit re-enables.)
7. **APK**: *Actions → Build Android APK → Run workflow*. After ~5–10 min, download `CR-Classroom-v0.2.0.apk` from the repo's **Releases**. Install on Android (allow “install unknown apps”). It is a debug-signed APK – fine for the pilot.

## Test checklist
1. Open `https://YOUR-API.onrender.com/health` → `{"status":"ok"}` (first call may take ~1 min).
2. Register with your `CREATOR_EMAIL` → get the 6-digit code by email → verify → you land on Home with a **Creator** badge and “Open Creator panel”.
3. Register a second account as *Teacher* → Creator panel shows the request → Approve.
4. Log in with *Email code*; test *Forgot password*; log out and log in on the APK with the same account.
5. Wrong code 5 times → code locks; resend after 60 s.

## Run locally later (optional)
`cd backend && cp .env.example .env` (set `DATABASE_URL`, `MAIL_PROVIDER=console`, `DEV_LOG_OTP=true`, `NODE_ENV=development`) → `npm install && npm start` → in `web`: `npm install && npm run dev`. Tests: `cd backend && npm test`.

## Folder map
`database/` SQL migrations · `backend/src/` API (`modules/auth|users|admin`, `lib`, `middleware`) · `web/src/` React app · `.github/workflows/` free deploy, APK build, keep-alive · `docs/` architecture, API, permissions, roadmap.
