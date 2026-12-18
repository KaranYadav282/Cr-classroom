import { Router } from 'express';
import { query, tx } from '../../db.js';
import { AppError, wrap } from '../../middleware/errors.js';
import { requireAuth } from '../../middleware/auth.js';
import { publicUser } from '../../lib/tokens.js';
import { updateMeSchema } from '../auth/schemas.js';

const router = Router();
router.use(requireAuth);

async function loadMe(userId) {
  const u = (await query('SELECT * FROM users WHERE id=$1', [userId])).rows[0];
  const sp = (await query('SELECT * FROM student_profiles WHERE user_id=$1', [userId])).rows[0];
  const tp = (await query('SELECT * FROM teacher_profiles WHERE user_id=$1', [userId])).rows[0];
  const rr = (await query(`SELECT id, requested_role, status, created_at FROM role_requests WHERE user_id=$1 ORDER BY created_at DESC LIMIT 5`, [userId])).rows;
  return {
    ...publicUser(u),
    studentProfile: sp && {
      collegeName: sp.college_name, departmentName: sp.department_name, course: sp.course,
      semester: sp.semester, section: sp.section, rollNumber: sp.roll_number, academicYear: sp.academic_year,
    },
    teacherProfile: tp && { collegeName: tp.college_name, departmentName: tp.department_name, employeeId: tp.employee_id, verified: tp.verified },
    roleRequests: rr.map((r) => ({ id: r.id, role: r.requested_role, status: r.status, createdAt: r.created_at })),
  };
}

/** GET /me  -> only ever returns the logged-in user's own data */
router.get('/', wrap(async (req, res) => res.json(await loadMe(req.user.id))));

/** PATCH /me -> permitted profile fields only (email and role cannot be changed here) */
router.patch('/', wrap(async (req, res) => {
  const b = updateMeSchema.parse(req.body);
  await tx(async (c) => {
    if (b.fullName || b.phone !== undefined) {
      try {
        await c.query('UPDATE users SET full_name=COALESCE($2, full_name), phone=COALESCE($3, phone), updated_at=now() WHERE id=$1',
          [req.user.id, b.fullName ?? null, b.phone ?? null]);
      } catch (e) {
        if (e.code === '23505') throw new AppError(409, 'PHONE_EXISTS', 'This mobile number is already used by another account.');
        throw e;
      }
    }
    if (b.profile) {
      const p = b.profile;
      await c.query(
        `INSERT INTO student_profiles(user_id, college_name, department_name, course, semester, section, roll_number, academic_year)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (user_id) DO UPDATE SET
           college_name=COALESCE($2, student_profiles.college_name), department_name=COALESCE($3, student_profiles.department_name),
           course=COALESCE($4, student_profiles.course), semester=COALESCE($5, student_profiles.semester),
           section=COALESCE($6, student_profiles.section), roll_number=COALESCE($7, student_profiles.roll_number),
           academic_year=COALESCE($8, student_profiles.academic_year)`,
        [req.user.id, p.collegeName ?? null, p.departmentName ?? null, p.course ?? null, p.semester ?? null, p.section ?? null, p.rollNumber ?? null, p.academicYear ?? null]);
    }
  });
  res.json(await loadMe(req.user.id));
}));

export default router;
