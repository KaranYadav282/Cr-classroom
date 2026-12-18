# Roles & permissions

Global: `USER`, `SUPER_ADMIN` (Creator). Per classroom: STUDENT, TEACHER member types + `classroom_admins` (CR flag + permission list).

Admin permission flags: `announcements, calendar, timetable, tasks, materials, members, polls, attendance, ai, admins`. The CR has all flags and is the only one who can change `admins` or transfer CR.

| Action | Student | Teacher | Admin (flagged) | CR | Creator |
|---|:-:|:-:|:-:|:-:|:-:|
| Read classroom content (member only) | ✓ | ✓ | ✓ | ✓ | – |
| Publish announcements | | ✓ | `announcements` | ✓ | |
| Calendar / timetable edit | | ✓ | `calendar`/`timetable` | ✓ | |
| Assignments create / review | submit | ✓ | `tasks` | ✓ | |
| Upload materials / Drive links | | ✓ | `materials` | ✓ | |
| Create polls | | ✓ | `polls` | ✓ | |
| Vote | ✓ | opt. | ✓ | ✓ | |
| Mark attendance (CR-recorded) | | official | `attendance` | ✓ | |
| Remove members / regenerate invite | | | `members` | ✓ | |
| Add/remove admins, transfer CR | | | | ✓ | |
| Use AI assistant | | opt. | `ai` | ✓ | |
| Approve teachers, monitoring, repair, backups | | | | | ✓ |

Rules: every classroom query is filtered by an active membership; removed members lose access immediately; all privileged changes are written to `activity_logs`.
