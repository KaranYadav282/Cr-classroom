import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

export default function Login() {
  const nav = useNavigate(); const { acceptLogin } = useAuth();
  const [mode, setMode] = useState('password'); // 'password' | 'otp'
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [code, setCode] = useState(''); const [sent, setSent] = useState(false);
  const [err, setErr] = useState(''); const [info, setInfo] = useState(''); const [busy, setBusy] = useState(false);

  async function run(fn) { setErr(''); setInfo(''); setBusy(true); try { await fn(); } catch (ex) {
    if (ex.code === 'EMAIL_NOT_VERIFIED') return nav(`/verify?email=${encodeURIComponent(email)}`);
    setErr(ex.message); } finally { setBusy(false); } }

  const passwordLogin = (e) => { e.preventDefault(); run(async () => { await acceptLogin(await api.login({ email, password })); nav('/home'); }); };
  const requestCode = (e) => { e.preventDefault(); run(async () => { await api.loginOtpRequest({ email }); setSent(true); setInfo('If that account exists, a code was emailed.'); }); };
  const verifyCode = (e) => { e.preventDefault(); run(async () => { await acceptLogin(await api.loginOtpVerify({ email, code })); nav('/home'); }); };

  return (
    <div className="wrap">
      <h1>Log in</h1>
      <div className="tabs">
        <button type="button" className={mode === 'password' ? '' : 'ghost'} onClick={() => setMode('password')}>Password</button>
        <button type="button" className={mode === 'otp' ? '' : 'ghost'} onClick={() => setMode('otp')}>Email code</button>
      </div>
      <form className="card" onSubmit={mode === 'password' ? passwordLogin : sent ? verifyCode : requestCode}>
        <label>Email</label><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        {mode === 'password' && (<><label>Password</label><input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></>)}
        {mode === 'otp' && sent && (<><label>6-digit code</label><input className="code" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /></>)}
        {err && <div className="err">{err}</div>}{info && <div className="okmsg">{info}</div>}
        <button disabled={busy}>{busy ? 'Please wait…' : mode === 'password' ? 'Log in' : sent ? 'Verify & log in' : 'Email me a code'}</button>
      </form>
      <p className="muted center"><Link to="/forgot">Forgot password?</Link> · <Link to="/register">Create account</Link></p>
    </div>
  );
}
