import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';

export default function Forgot() {
  const nav = useNavigate();
  const [email, setEmail] = useState(''); const [code, setCode] = useState(''); const [pw, setPw] = useState('');
  const [step, setStep] = useState(1); const [err, setErr] = useState(''); const [info, setInfo] = useState(''); const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setErr(''); setInfo(''); setBusy(true);
    try {
      if (step === 1) { await api.forgot({ email }); setStep(2); setInfo('If that account exists, a reset code was emailed.'); }
      else { await api.reset({ email, code, newPassword: pw }); nav('/login'); }
    } catch (ex) {
      const d = ex.details && Object.values(ex.details).flat().join(', ');
      setErr(d || ex.message);
    } finally { setBusy(false); }
  }
  return (
    <div className="wrap">
      <h1>Reset password</h1>
      <form className="card" onSubmit={submit}>
        <label>Email</label><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        {step === 2 && (<>
          <label>6-digit code</label><input className="code" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          <label>New password</label><input required type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
        </>)}
        {err && <div className="err">{err}</div>}{info && <div className="okmsg">{info}</div>}
        <button disabled={busy}>{step === 1 ? 'Send reset code' : 'Set new password'}</button>
      </form>
      <p className="muted center"><Link to="/login">Back to log in</Link></p>
    </div>
  );
}
