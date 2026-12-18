import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

export default function Home() {
  const { user, logout } = useAuth();
  const sp = user.studentProfile;
  const pendingTeacher = user.roleRequests?.find((r) => r.role === 'TEACHER' && r.status === 'PENDING');
  return (
    <div className="wrap">
      <h1>{greet()}, {user.fullName.split(' ')[0]}!</h1>
      {sp && (sp.course || sp.section) && <div className="muted">{[sp.course, sp.section && `Section ${sp.section}`, sp.semester && `Semester ${sp.semester}`].filter(Boolean).join(' | ')}</div>}
      <div className="card">
        <h2>Your profile</h2>
        <div className="muted">Email: {user.email}{user.phone ? ` · Mobile: ${user.phone}` : ''}</div>
        {sp?.collegeName && <div className="muted">College: {sp.collegeName}</div>}
        {sp?.rollNumber && <div className="muted">Roll number: {sp.rollNumber}</div>}
        <div style={{ marginTop: 8 }}>
          <span className="pill">{user.role === 'SUPER_ADMIN' ? 'Creator' : 'Member'}</span>{' '}
          {user.teacherProfile?.verified && <span className="pill">Verified teacher</span>}
          {pendingTeacher && <span className="pill">Teacher approval pending</span>}
        </div>
      </div>
      <div className="card"><h2>Classrooms</h2><div className="muted">Classroom creation, joining codes, timetable, announcements and tasks arrive in Phase 3 and 4.</div></div>
      {user.role === 'SUPER_ADMIN' && <Link to="/creator"><button className="ghost">Open Creator panel</button></Link>}
      <button className="ghost" onClick={logout}>Log out</button>
    </div>
  );
}
