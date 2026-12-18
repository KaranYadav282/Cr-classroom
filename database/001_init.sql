-- ============================================================
-- CR Management App - Initial schema (PostgreSQL 14+)
-- Works on Neon / Supabase free tiers. Run once (backend/src/migrate.js does it).
-- ============================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------- IDENTITY & AUTH ----------
CREATE TABLE users (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email            text NOT NULL,
  phone            text,
  phone_verified   boolean NOT NULL DEFAULT false,   -- SMS OTP is paid, so phone is stored but unverified
  password_hash    text NOT NULL,
  full_name        text NOT NULL,
  global_role      text NOT NULL DEFAULT 'USER' CHECK (global_role IN ('USER','SUPER_ADMIN')),
  status           text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','SUSPENDED')),
  email_verified_at timestamptz,
  photo_url        text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_uq ON users (lower(email));
CREATE UNIQUE INDEX users_phone_uq ON users (phone) WHERE phone IS NOT NULL;

CREATE TABLE email_otps (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email       text NOT NULL,
  purpose     text NOT NULL CHECK (purpose IN ('VERIFY_EMAIL','LOGIN','RESET_PASSWORD')),
  code_hash   text NOT NULL,
  attempts    int  NOT NULL DEFAULT 0,
  expires_at  timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX email_otps_lookup ON email_otps (lower(email), purpose, created_at DESC);

CREATE TABLE sessions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash text NOT NULL UNIQUE,
  user_agent         text,
  ip                 text,
  expires_at         timestamptz NOT NULL,
  revoked_at         timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user ON sessions (user_id);

-- Teachers (and later CRs) cannot self-assign privileged roles: they request, the Creator approves.
CREATE TABLE role_requests (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requested_role text NOT NULL CHECK (requested_role IN ('TEACHER','CR')),
  note           text,
  status         text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  reviewed_by    uuid REFERENCES users(id),
  reviewed_at    timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now()
);

-- ---------- INSTITUTION ----------
CREATE TABLE colleges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE, city text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  name text NOT NULL, UNIQUE (college_id, name)
);
CREATE TABLE student_profiles (
  user_id       uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  college_id    uuid REFERENCES colleges(id), department_id uuid REFERENCES departments(id),
  college_name  text, department_name text,           -- free text until the college is added by the Creator
  course        text, semester int, section text, roll_number text, academic_year text
);
CREATE TABLE teacher_profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  college_id uuid REFERENCES colleges(id), department_id uuid REFERENCES departments(id),
  college_name text, department_name text, employee_id text, verified boolean NOT NULL DEFAULT false
);

-- ---------- CLASSROOMS ----------
CREATE TABLE classrooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  college_id uuid REFERENCES colleges(id), department_id uuid REFERENCES departments(id),
  college_name text, department_name text, course text,
  semester int, section text, academic_year text,
  created_by uuid NOT NULL REFERENCES users(id),
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE classroom_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  member_type text NOT NULL CHECK (member_type IN ('STUDENT','TEACHER')),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','REMOVED')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  removed_at timestamptz, removed_by uuid REFERENCES users(id),
  UNIQUE (classroom_id, user_id)
);
-- Admin layer: one CR per classroom (partial unique index) + any number of admins with granular permissions
CREATE TABLE classroom_admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  is_cr boolean NOT NULL DEFAULT false,
  permissions text[] NOT NULL DEFAULT '{}',  -- e.g. announcements, calendar, timetable, tasks, materials, members, polls, attendance, ai, admins
  granted_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz,
  UNIQUE (classroom_id, user_id)
);
CREATE UNIQUE INDEX one_cr_per_classroom ON classroom_admins (classroom_id) WHERE is_cr AND revoked_at IS NULL;
CREATE TABLE classroom_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE, link_token text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true, expires_at timestamptz,
  created_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE membership_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id),
  action text NOT NULL CHECK (action IN ('JOINED','REMOVED','REJOINED','ADMIN_ADDED','ADMIN_REMOVED','CR_TRANSFERRED')),
  actor_id uuid REFERENCES users(id), detail jsonb, created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------- ACADEMICS ----------
CREATE TABLE subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  name text NOT NULL, code text, teacher_id uuid REFERENCES users(id), UNIQUE (classroom_id, name)
);
CREATE TABLE announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  title text NOT NULL, body text, priority text NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('LOW','NORMAL','HIGH','URGENT')),
  publish_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz,
  created_by uuid NOT NULL REFERENCES users(id), deleted_at timestamptz,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX announcements_class ON announcements (classroom_id, publish_at DESC);
CREATE TABLE attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  owner_type text NOT NULL, owner_id uuid NOT NULL,
  file_name text, mime_type text, size_bytes bigint, storage_path text, url text,
  uploaded_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE calendar_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('QUIZ','INTERNAL_EXAM','PRACTICAL_EXAM','ASSIGNMENT','LAB_RECORD','PROJECT','EVENT','HOLIDAY','WORKSHOP','SEMINAR','OTHER')),
  title text NOT NULL, subject_id uuid REFERENCES subjects(id), description text,
  starts_at timestamptz NOT NULL, ends_at timestamptz,
  teacher_id uuid REFERENCES users(id), reminder_minutes int[] NOT NULL DEFAULT '{1440,60}',
  created_by uuid NOT NULL REFERENCES users(id), deleted_at timestamptz, version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX calendar_class_time ON calendar_events (classroom_id, starts_at);
CREATE TABLE timetable_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  day_of_week int NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  period_no int NOT NULL, subject_id uuid REFERENCES subjects(id), subject_name text,
  teacher_id uuid REFERENCES users(id), teacher_name text,
  start_time time NOT NULL, end_time time NOT NULL, room text, notes text,
  version int NOT NULL DEFAULT 1, updated_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (classroom_id, day_of_week, period_no)
);
CREATE TABLE assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  task_type text NOT NULL DEFAULT 'ASSIGNMENT' CHECK (task_type IN ('ASSIGNMENT','LAB_RECORD','PRACTICAL_FILE','PROJECT','OTHER')),
  title text NOT NULL, subject_id uuid REFERENCES subjects(id), description text, instructions text,
  assigned_at timestamptz NOT NULL DEFAULT now(), due_at timestamptz NOT NULL,
  accepts_submissions boolean NOT NULL DEFAULT false, teacher_id uuid REFERENCES users(id),
  created_by uuid NOT NULL REFERENCES users(id), deleted_at timestamptz, version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED','REVIEWED','RETURNED','MARKED_DONE')),
  file_url text, drive_link text, note text, feedback text, grade text,
  submitted_at timestamptz NOT NULL DEFAULT now(), reviewed_by uuid REFERENCES users(id), reviewed_at timestamptz,
  UNIQUE (assignment_id, student_id)
);
CREATE TABLE study_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('PDF','DRIVE_LINK')),
  title text NOT NULL, subject_id uuid REFERENCES subjects(id), semester int, description text,
  file_url text, storage_path text, drive_url text, size_bytes bigint,
  uploaded_by uuid NOT NULL REFERENCES users(id), deleted_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------- ATTENDANCE (CR-recorded is NOT official college attendance) ----------
CREATE TABLE attendance_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  session_date date NOT NULL, subject_id uuid REFERENCES subjects(id), period_no int,
  source text NOT NULL CHECK (source IN ('CR_RECORDED','TEACHER_RECORDED')),
  marked_by uuid NOT NULL REFERENCES users(id), submitted_to uuid REFERENCES users(id), submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES users(id), status text NOT NULL CHECK (status IN ('PRESENT','ABSENT')),
  recorded_at timestamptz NOT NULL DEFAULT now(), UNIQUE (session_id, student_id)
);
CREATE TABLE attendance_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id uuid NOT NULL REFERENCES attendance_records(id) ON DELETE CASCADE,
  old_status text NOT NULL, new_status text NOT NULL, reason text,
  changed_by uuid NOT NULL REFERENCES users(id), changed_at timestamptz NOT NULL DEFAULT now()
);

-- ---------- POLLS ----------
CREATE TABLE polls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  title text NOT NULL, question text NOT NULL, is_anonymous boolean NOT NULL DEFAULT false,
  results_visibility text NOT NULL DEFAULT 'AFTER_VOTE' CHECK (results_visibility IN ('LIVE','AFTER_VOTE','AFTER_CLOSE','CREATOR_ONLY')),
  closes_at timestamptz NOT NULL, created_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE poll_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES polls(id) ON DELETE CASCADE, label text NOT NULL, position int NOT NULL DEFAULT 0
);
-- who voted (always stored, prevents double votes) is separate from what they chose (no user_id when anonymous)
CREATE TABLE poll_voters (
  poll_id uuid NOT NULL REFERENCES polls(id) ON DELETE CASCADE, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  voted_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (poll_id, user_id)
);
CREATE TABLE poll_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  option_id uuid NOT NULL REFERENCES poll_options(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) -- NULL for anonymous polls
);

-- ---------- ENGAGEMENT ----------
CREATE TABLE discussions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES subjects(id), title text NOT NULL, body text, author_id uuid NOT NULL REFERENCES users(id),
  deleted_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE discussion_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  discussion_id uuid NOT NULL REFERENCES discussions(id) ON DELETE CASCADE,
  body text NOT NULL, author_id uuid NOT NULL REFERENCES users(id), deleted_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE content_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid REFERENCES classrooms(id) ON DELETE CASCADE,
  target_type text NOT NULL, target_id uuid NOT NULL, reason text, reported_by uuid NOT NULL REFERENCES users(id),
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','RESOLVED','DISMISSED')), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE lost_found_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('LOST','FOUND')), title text NOT NULL, description text, photo_url text,
  contact_via_app boolean NOT NULL DEFAULT true, status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','CLAIMED','CLOSED')),
  posted_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------- NOTIFICATIONS ----------
CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  classroom_id uuid REFERENCES classrooms(id) ON DELETE CASCADE,
  type text NOT NULL, title text NOT NULL, body text, ref_type text, ref_id uuid,
  dedupe_key text, read_at timestamptz, pushed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX notifications_dedupe ON notifications (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE TABLE notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  announcements boolean NOT NULL DEFAULT true, deadlines boolean NOT NULL DEFAULT true, exams boolean NOT NULL DEFAULT true,
  timetable boolean NOT NULL DEFAULT true, polls boolean NOT NULL DEFAULT true, quiet_start time, quiet_end time
);
CREATE TABLE device_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE, platform text NOT NULL CHECK (platform IN ('ANDROID','WEB')),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE reminder_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_type text NOT NULL, source_id uuid NOT NULL, fire_at timestamptz NOT NULL,
  title text NOT NULL, body text, status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','SENT','FAILED','CANCELLED')),
  attempts int NOT NULL DEFAULT 0, dedupe_key text NOT NULL UNIQUE
);
CREATE INDEX reminder_due ON reminder_jobs (status, fire_at);

-- ---------- AI ----------
CREATE TABLE ai_command_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id), input_mode text NOT NULL CHECK (input_mode IN ('TEXT','VOICE')),
  raw_text text NOT NULL, engine text NOT NULL DEFAULT 'RULES',
  proposal jsonb, status text NOT NULL DEFAULT 'PROPOSED' CHECK (status IN ('PROPOSED','CONFIRMED','REJECTED','APPLIED','UNDONE','FAILED')),
  applied_changes jsonb, created_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz
);

-- ---------- OPERATIONS ----------
CREATE TABLE activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid REFERENCES classrooms(id) ON DELETE SET NULL,
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL, entity_type text, entity_id uuid,
  before_value jsonb, after_value jsonb, ip text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_class ON activity_logs (classroom_id, created_at DESC);
CREATE TABLE backups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('AUTO','MANUAL')), location text, size_bytes bigint,
  checksum text, verified_at timestamptz, created_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE system_errors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL, message text NOT NULL, stack text, context jsonb,
  resolved_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE repair_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_by uuid REFERENCES users(id), steps jsonb NOT NULL DEFAULT '[]', outcome text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE app_settings (key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
INSERT INTO app_settings(key, value) VALUES ('maintenance_mode','false'), ('min_app_version','"1.0.0"');

-- ---------- SECURITY: block Supabase/PostgREST public access; only the backend (owner role) reads/writes ----------
DO $$ DECLARE t record; BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
