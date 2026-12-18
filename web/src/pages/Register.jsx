import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';

export default function Register() {
  const nav = useNavigate();
  const [f, setF] = useState({ role: 'STUDENT', fullName: '', email: '', phone: '', password: '', collegeName: '', departmentName: '', course: '', semester: '', section: '', rollNumber: '', academicYear: '', employeeId: '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const profile = { collegeName: f.collegeName, departmentName: f.departmentName, course: f.course, section: f.section, rollNumber: f.rollNumber, academicYear: f.academicYear, employeeId: f.employeeId };
      if (f.semester) profile.semester = Number(f.semester);
      Object.keys(profile).forEach((k) => profile[k] === '' && delete profile[k]);
      await api.register({ email: f.email, password: f.password, fullName: f.fullName, phone: f.phone || undefined, role: f.role, profile });
      nav(`/verify?email=${encodeURIComponent(f.email)}`);
    } catch (ex) {
      const d = ex.details && Object.entries(ex.details).map(([k, v]) => `${k}: ${v.join(', ')}`).join(' · ');
      setErr(d || ex.message);
    } finally { setBusy(false); }
  }

  return (
    <div className="wrap">
      <h1>Create account</h1>
      <form className="card" onSubmit={submit}>
        <label>I am a</label>
        <select value={f.role} onChange={set('role')}><option value="STUDENT">Student</option><option value="TEACHER">Teacher (needs approval)</option></select>
        {f.role === 'TEACHER' && <div className="muted" style={{ marginTop: 6 }}>Teacher access is granted after the app administrator approves your request. Until then you can use the app as a regular member.</div>}
        <label>Full name</label><input required value={f.fullName} onChange={set('fullName')} autoComplete="name" />
        <label>Email</label><input required type="email" value={f.email} onChange={set('email')} autoComplete="email" />
        <label>Mobile number (optional)</label><input value={f.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" />
        <label>Password</label><input required type="password" value={f.password} onChange={set('password')} autoComplete="new-password" />
        <div className="muted">At least 8 characters with a letter and a number.</div>
        <label>College / university</label><input value={f.collegeName} onChange={set('collegeName')} />
        <div className="row">
          <div><label>Department</label><input value={f.departmentName} onChange={set('departmentName')} /></div>
          <div><label>Course</label><input value={f.course} onChange={set('course')} placeholder="B.Tech Data Science" /></div>
        </div>
        {f.role === 'STUDENT' ? (
          <div className="row">
            <div><label>Semester</label><input type="number" min="1" max="12" value={f.semester} onChange={set('semester')} /></div>
            <div><label>Section</label><input value={f.section} onChange={set('section')} /></div>
            <div><label>Roll number</label><input value={f.rollNumber} onChange={set('rollNumber')} /></div>
            <div><label>Academic year</label><input value={f.academicYear} onChange={set('academicYear')} placeholder="2025-26" /></div>
          </div>
        ) : (<><label>Employee ID</label><input value={f.employeeId} onChange={set('employeeId')} /></>)}
        {err && <div className="err">{err}</div>}
        <button disabled={busy}>{busy ? 'Creating…' : 'Create account & send code'}</button>
      </form>
      <p className="muted center">Already registered? <Link to="/login">Log in</Link></p>
    </div>
  );
}
