import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

const features = [
  ['📢', 'Announcements', 'One notice board for the whole class.'],
  ['🗓️', 'Timetable & calendar', 'Always-current schedule, quizzes and exams.'],
  ['📝', 'Assignments', 'Deadlines, submissions and reminders.'],
  ['✅', 'Attendance', 'CR-recorded attendance with full history.'],
  ['🗳️', 'Polls', 'Decide dates and plans together.'],
  ['🤖', 'AI assistant', 'Tell it what to schedule. You confirm before anything is saved.'],
];

export default function Landing() {
  const { user } = useAuth();
  return (
    <div className="wrap wide">
      <div className="hero">
        <h1>CR Classroom</h1>
        <p>Everything happening in your college class, in one place – for students, CRs and teachers.</p>
        {user ? <Link to="/home"><button>Open my dashboard</button></Link> : (
          <div className="row"><Link to="/register"><button>Create account</button></Link><Link to="/login"><button className="ghost">Log in</button></Link></div>
        )}
      </div>
      <div className="grid">
        {features.map(([i, t, d]) => <div className="card" key={t}><h2>{i} {t}</h2><div className="muted">{d}</div></div>)}
      </div>
      <div className="card"><h2>Get the Android app</h2><div className="muted">Download the APK from the project's GitHub Releases page (link added after your first build), then allow “install unknown apps” for your browser.</div></div>
      <p className="muted center">Help: contact your class CR or the app administrator.</p>
    </div>
  );
}
