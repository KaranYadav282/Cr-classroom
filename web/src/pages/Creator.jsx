import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

export default function Creator() {
  const [stats, setStats] = useState(null); const [reqs, setReqs] = useState([]); const [err, setErr] = useState('');
  const load = async () => {
    try { const [s, r] = await Promise.all([api.stats(), api.roleRequests('PENDING')]); setStats(s); setReqs(r.requests); }
    catch (ex) { setErr(ex.message); }
  };
  useEffect(() => { load(); }, []);
  const decide = async (id, d) => {
    if (!window.confirm(`${d === 'APPROVE' ? 'Approve' : 'Reject'} this request?`)) return;
    try { await api.decide(id, d); load(); } catch (ex) { setErr(ex.message); }
  };
  return (
    <div className="wrap wide">
      <h1>Creator panel</h1>
      {err && <div className="err">{err}</div>}
      {stats && <div className="grid">
        <div className="card"><h2>{stats.users}</h2><div className="muted">Users</div></div>
        <div className="card"><h2>{stats.classrooms}</h2><div className="muted">Classrooms</div></div>
        <div className="card"><h2>{stats.open_errors}</h2><div className="muted">Open errors</div></div>
        <div className="card"><h2>{(Number(stats.db_bytes) / 1048576).toFixed(1)} MB</h2><div className="muted">Database size (free limit ≈ 512 MB–1 GB)</div></div>
      </div>}
      <div className="card"><h2>Pending teacher requests</h2>
        {reqs.length === 0 && <div className="muted">No pending requests.</div>}
        {reqs.map((r) => (
          <div key={r.id} style={{ padding: '10px 0', borderTop: '1px solid var(--line)' }}>
            <b>{r.full_name}</b> <span className="muted">{r.email}</span>
            <div className="muted">{[r.college_name, r.department_name, r.employee_id && `ID ${r.employee_id}`].filter(Boolean).join(' · ') || 'No details given'}</div>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button className="small" onClick={() => decide(r.id, 'APPROVE')}>Approve</button>
              <button className="small ghost" onClick={() => decide(r.id, 'REJECT')}>Reject</button>
            </div>
          </div>))}
      </div>
      <Link to="/home"><button className="ghost">Back</button></Link>
    </div>
  );
}
