import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { ErrorBox, FieldError } from '../components/ui.jsx';

const Shell = ({ title, children }) => <div className="auth"><div className="panel"><span className="logo">GST Task Manager</span><div className="card"><h1>{title}</h1>{children}</div></div></div>;

export function ForgotPassword() {
  const [email, setEmail] = useState(''); const [msg, setMsg] = useState(''); const [err, setErr] = useState(null); const [busy, setBusy] = useState(false);
  const submit = async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { setMsg((await api('/auth/forgot-password', { method: 'POST', body: { email } })).message); } catch (x) { setErr(x); } finally { setBusy(false); } };
  return (
    <Shell title="Reset your password">
      {msg ? <div className="alert ok" role="status">{msg}</div> : (
        <form onSubmit={submit}><ErrorBox error={err} />
          <p className="muted">Enter your work email and we will send a reset link.</p>
          <div className="field"><label htmlFor="e">Work email</label><input id="e" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        </form>)}
      <p className="small" style={{ marginTop: '1rem' }}><Link to="/login">Back to sign in</Link></p>
    </Shell>
  );
}

function SetPassword({ title, endpoint, cta, doneMessage, signsIn }) {
  const [sp] = useSearchParams(); const token = sp.get('token') || '';
  const { adopt } = useAuth(); const nav = useNavigate();
  const [password, setPassword] = useState(''); const [err, setErr] = useState(null); const [done, setDone] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { const d = await api(endpoint, { method: 'POST', body: { token, password } }); if (signsIn) { adopt(d); nav('/', { replace: true }); } else setDone(d.message || doneMessage); }
    catch (x) { setErr(x); } finally { setBusy(false); }
  };
  if (!token) return <Shell title={title}><div className="alert error">This link is missing its token. Open the full link from your email.</div></Shell>;
  return (
    <Shell title={title}>
      {done ? <><div className="alert ok" role="status">{done}</div><Link className="btn" to="/login">Go to sign in</Link></> : (
        <form onSubmit={submit}><ErrorBox error={err} />
          <div className="field"><label htmlFor="np">New password</label><input id="np" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} /><div className="muted small">At least 8 characters with a letter and a number.</div><FieldError error={err} name="password" /></div>
          <button className="btn" disabled={busy}>{busy ? 'Saving…' : cta}</button>
        </form>)}
    </Shell>
  );
}
export const ResetPassword = () => <SetPassword title="Choose a new password" endpoint="/auth/reset-password" cta="Save new password" doneMessage="Password updated." />;
export const AcceptInvite = () => <SetPassword title="Accept your invitation" endpoint="/auth/accept-invite" cta="Set password and join" signsIn />;
