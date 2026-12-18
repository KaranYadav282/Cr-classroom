import { query } from '../db.js';

export async function audit({ classroomId = null, actorId = null, action, entityType = null, entityId = null, before = null, after = null, ip = null }) {
  try {
    await query(
      `INSERT INTO activity_logs(classroom_id, actor_id, action, entity_type, entity_id, before_value, after_value, ip)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [classroomId, actorId, action, entityType, entityId, before, after, ip],
    );
  } catch (e) {
    console.error('audit failed', e.message); // auditing must never break the request
  }
}
