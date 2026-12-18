# Roadmap (free-tier edition)

| Phase | Deliverable | Status |
|---|---|---|
| 1 | Architecture, DB schema (42 tables), API plan, folders, free deploy pipeline | ✅ this package |
| 2 | Registration, email OTP, login, sessions, reset, teacher approval, Creator panel, web UI, APK pipeline | ✅ this package (needs your live test) |
| 3 | Classrooms, codes/links, members, multi-admin, CR transfer, history | next |
| 4 | Announcements, calendar, timetable, assignments, Drive links, (PDF upload via free storage) | |
| 5 | Student/teacher dashboards, attendance, discussions | |
| 6 | FCM push, reminders (cron), polls | |
| 7 | AI assistant: rules engine + date parser, confirm/undo; optional free LLM; voice | |
| 8 | Creator health, repair, backups, error log | |
| 9 | Offline cache/queue, PDF/Excel export, lost & found | |
| 10 | Security review, performance, docs, release signing | |

Pilot limits to remember: Neon 1 GB DB, Render 750 free hours/month, cold starts ≈ 1 min, Gmail relay ≈ 100 emails/day (≈ 100 OTPs/day). Re-check each provider's free limits before the college pilot – they change.
