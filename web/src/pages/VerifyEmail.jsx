import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

export default function VerifyEmail() {
  const [sp] = useSearchParams(); const email = sp.get('email') || '';
  const nav = useNavigate(); const { acceptLogin } = useAuth();
  const [code, setCode] = useState(''); const [err, setErr] = useState(''); const [info, setInfo] = useState(''); const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await acceptLogin(await api.verifyEmail({ email, code })); nav('/home'); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  }
  async function resend() {
    setErr(''); setInfo('');
    try { await api.resend({ email, purpose: 'VERIFY_EMAIL' }); setInfo('A new code was sent.'); } catch (ex) { setErr(ex.message); }
  }
  return (
    <div className="wrap">
      <h1>Verify your email</h1>
      <form className="card" onSubmit={submit}>
        <div className="muted">We sent a 6-digit code to <b>{email}</b>. Check spam if you don't see it.</div>
        <label>Code</label>
        <input className="code" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
        {err && <div className="err">{err}</div>}{info && <div className="okmsg">{info}</div>}
        <button disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Verify'}</button>
        <button type="button" className="ghost" onClick={resend}>Resend code</button>
      </form>
      <p className="muted center"><Link to="/login">Back to log in</Link></p>
    </div>
  );
}
