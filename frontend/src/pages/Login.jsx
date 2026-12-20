import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { ErrorBox } from '../components/ui.jsx';

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { await login(f.email, f.password); nav(loc.state?.from || '/', { replace: true }); }
    catch (x) { setErr(x); } finally { setBusy(false); }
  };
  return (
    <div className="auth"><div className="panel">
      <span className="logo">GST Task Manager</span>
      <form className="card" onSubmit={submit} noValidate>
        <h1>Sign in</h1>
        <ErrorBox error={err} />
        <div className="field"><label htmlFor="email">Work email</label><input id="email" type="email" autoComplete="username" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div className="field"><label htmlFor="pw">Password</label><input id="pw" type="password" autoComplete="current-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
        <button className="btn" style={{ width: '100%' }} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="small" style={{ marginTop: '1rem' }}><Link to="/forgot-password">Forgot your password?</Link></p>
        <p className="small">Registering a new company? <Link to="/register">Verify your GSTIN and create a workspace</Link>. Employees: use the invitation link from your admin.</p>
      </form>
    </div></div>
  );
}
