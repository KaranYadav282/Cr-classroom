import { Router } from 'express';
import { z } from 'zod';
import { query, tx } from '../../db.js';
import { AppError, wrap } from '../../middleware/errors.js';
import { requireAuth, requireSuperAdmin } from '../../middleware/auth.js';
import { audit } from '../../lib/audit.js';

const router = Router();
router.use(requireAuth, requireSuperAdmin);

/** GET /admin/role-requests?status=PENDING */
router.get('/role-requests', wrap(async (req, res) => {
  const status = z.enum(['PENDING', 'APPROVED', 'REJECTED']).default('PENDING').parse(req.query.status || 'PENDING');
  const r = await query(
    `SELECT rr.id, rr.requested_role, rr.status, rr.note, rr.created_at, u.id AS user_id, u.full_name, u.email,
            tp.college_name, tp.department_name, tp.employee_id
       FROM role_requests rr JOIN users u ON u.id = rr.user_id LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
      WHERE rr.status=$1 ORDER BY rr.created_at DESC LIMIT 100`, [status]);
  res.json({ requests: r.rows });
}));

/** POST /admin/role-requests/:id/decision { decision: APPROVE | REJECT } */
router.post('/role-requests/:id/decision', wrap(async (req, res) => {
  const id = z.string().uuid().parse(req.params.id);
  const { decision } = z.object({ decision: z.enum(['APPROVE', 'REJECT']) }).parse(req.body);
  const out = await tx(async (c) => {
    const rr = (await c.query('SELECT * FROM role_requests WHERE id=$1 FOR UPDATE', [id])).rows[0];
    if (!rr) throw new AppError(404, 'NOT_FOUND', 'Request not found.');
    if (rr.status !== 'PENDING') throw new AppError(409, 'ALREADY_DECIDED', 'This request was already decided.');
    const status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    await c.query('UPDATE role_requests SET status=$2, reviewed_by=$3, reviewed_at=now() WHERE id=$1', [id, status, req.user.id]);
    if (decision === 'APPROVE' && rr.requested_role === 'TEACHER') {
      await c.query('UPDATE teacher_profiles SET verified=true WHERE user_id=$1', [rr.user_id]);
    }
    return { rr, status };
  });
  await audit({ actorId: req.user.id, action: `ROLE_REQUEST_${out.status}`, entityType: 'role_request', entityId: id,
    before: { status: 'PENDING' }, after: { status: out.status, role: out.rr.requested_role, userId: out.rr.user_id }, ip: req.ip });
  res.json({ id, status: out.status });
}));

/** GET /admin/stats -> basic monitoring numbers (expanded in Phase 8) */
router.get('/stats', wrap(async (req, res) => {
  const r = await query(`SELECT (SELECT count(*) FROM users)::int AS users,
                                (SELECT count(*) FROM classrooms)::int AS classrooms,
                                (SELECT count(*) FROM system_errors WHERE resolved_at IS NULL)::int AS open_errors,
                                pg_database_size(current_database())::bigint AS db_bytes`);
  res.json(r.rows[0]);
}));

export default router;
