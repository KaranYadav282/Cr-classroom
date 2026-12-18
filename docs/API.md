# API reference (✅ = implemented in this package)

Errors: `{ "error": { "code", "message", "details?" } }`. Auth: `Authorization: Bearer <accessToken>`.

## Phase 2 – Auth & users ✅
| Method | Path | Body → Result |
|---|---|---|
| POST | /auth/register | email, password, fullName, phone?, role STUDENT\|TEACHER, profile{} → 201, emails code |
| POST | /auth/verify-email | email, code → user + tokens |
| POST | /auth/resend-otp | email, purpose → generic 200 |
| POST | /auth/login | email, password → user + tokens (403 EMAIL_NOT_VERIFIED re-sends code) |
| POST | /auth/login-otp/request · /verify | email · email, code |
| POST | /auth/refresh | refreshToken → new tokens (rotation) |
| POST | /auth/logout | refreshToken |
| POST | /auth/forgot-password · /reset-password | email · email, code, newPassword |
| GET / PATCH | /me | own profile; PATCH fullName, phone, profile{} |
| GET | /admin/role-requests?status= | Creator only |
| POST | /admin/role-requests/:id/decision | decision APPROVE\|REJECT |
| GET | /admin/stats | Creator only |
| GET | /health · POST /internal/tick | monitoring · cron (secret header) |

## Phase 3 – Classrooms (next)
POST /classrooms · GET /classrooms · POST /classrooms/join {code|token} · GET /classrooms/:id/members · DELETE /classrooms/:id/members/:userId · POST/DELETE /classrooms/:id/admins · POST /classrooms/:id/transfer-cr · POST /classrooms/:id/invite/regenerate · POST /classrooms/:id/invite/disable · GET /classrooms/:id/history

## Phase 4–9 (planned)
`/classrooms/:id/{announcements,calendar,timetable,assignments,materials,attendance,polls,discussions,lost-found,activity,export/{pdf|xlsx|csv}}` · `/assignments/:id/submissions` · `/notifications`, `/me/devices`, `/me/notification-preferences` · `/classrooms/:id/ai/{propose,confirm,reject,undo}` · `/admin/{repair,backups,errors,maintenance}`
