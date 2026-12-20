import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { validateGstin } from '../gstin';
import { ErrorBox, FieldError, fmtDateTime } from '../components/ui.jsx';

const STEPS = ['GSTIN', 'CAPTCHA', 'Review & confirm'];

export default function RegisterCompany() {
  const { adopt } = useAuth();
  const nav = useNavigate();
  const [integration, setIntegration] = useState(null); // { configured, source }
  const [step, setStep] = useState(0);
  const [gstin, setGstin] = useState('');
  const [gstinErr, setGstinErr] = useState('');
  const [captcha, setCaptcha] = useState({ lookupRef: '', image: '' });
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState(null); // { lookupRef, data, source, fetchedAt } – exactly what the server returned
  const [owner, setOwner] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api('/gst/status').then(setIntegration).catch(() => setIntegration({ configured: false, unreachable: true })); }, []);

  const loadCaptcha = async (g = gstin) => {
    const d = await api('/gst/captcha', { method: 'POST', body: { gstin: g.trim().toUpperCase() } });
    setCaptcha({ lookupRef: d.lookupRef, image: d.captchaImage }); setAnswer('');
  };
  const startVerification = async (e) => {
    e.preventDefault(); setErr(null);
    const v = validateGstin(gstin); setGstinErr(v); if (v) return;
    setBusy(true);
    try { await loadCaptcha(); setStep(1); } catch (x) { setErr(x); } finally { setBusy(false); }
  };
  const lookup = async (e) => {
    e.preventDefault(); setErr(null); setBusy(true);
    try {
      setResult(await api('/gst/lookup', { method: 'POST', body: { lookupRef: captcha.lookupRef, captcha: answer } }));
      setStep(2);
    } catch (x) {
      setErr(x);
      if (x.details?.needsNewCaptcha) { try { await loadCaptcha(); } catch { /* the original error stays visible */ } }
    } finally { setBusy(false); }
  };
  const confirm = async (e) => {
    e.preventDefault(); setErr(null); setBusy(true);
    try { const d = await api('/auth/register-company', { method: 'POST', body: { lookupRef: result.lookupRef, confirm: true, owner } }); adopt(d); nav('/', { replace: true }); }
    catch (x) { setErr(x); } finally { setBusy(false); }
  };
  const cancel = () => { setStep(0); setResult(null); setCaptcha({ lookupRef: '', image: '' }); setAnswer(''); setErr(null); };
  const d = result?.data;

  return (
    <div className="auth"><div className="panel">
      <Link className="logo" to="/login">GST Task Manager</Link>
      <div className="card">
        <h1>Register your company</h1>
        <p className="muted">Your workspace is created from your real GST registration. You will type the CAPTCHA yourself; nothing is auto-filled until the GST service answers.</p>
        <div className="steps" aria-label="Progress">{STEPS.map((s, i) => <span key={s} className={i === step ? 'on' : i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}>{s}</span>)}</div>

        {integration && !integration.configured && (
          <div className="alert warn" role="alert"><b>GST lookup is not available on this server.</b> {integration.unreachable ? 'The API could not be reached.' : 'No permitted GST data provider has been configured, so a company cannot be registered yet. The server administrator must complete the setup in docs/GST_INTEGRATION.md.'}</div>
        )}
        <ErrorBox error={err} />

        {step === 0 && (
          <form onSubmit={startVerification} noValidate>
            <div className="field"><label htmlFor="gstin">Company GSTIN</label>
              <input id="gstin" value={gstin} maxLength={15} autoCapitalize="characters" autoComplete="off" aria-invalid={!!gstinErr} aria-describedby="gstin-h" onChange={(e) => { setGstin(e.target.value.toUpperCase()); setGstinErr(''); }} placeholder="e.g. 27AAAAA0000A1Z5" />
              <div id="gstin-h" className="muted small">15 characters. We check the format and check digit before contacting the GST service.</div>
              {gstinErr && <div className="err" role="alert">{gstinErr}</div>}<FieldError error={err} name="gstin" /></div>
            <div className="actions"><button className="btn" disabled={busy || !integration?.configured}>{busy ? 'Requesting CAPTCHA…' : 'Continue to CAPTCHA'}</button></div>
            <p className="small" style={{ marginTop: '1rem' }}>Already have an account? <Link to="/login">Sign in</Link></p>
          </form>
        )}

        {step === 1 && (
          <form onSubmit={lookup} noValidate>
            <p>Enter the characters shown for <b>{gstin}</b>. The CAPTCHA expires in 5 minutes.</p>
            <div className="captcha-box">
              {captcha.image ? <img src={captcha.image} alt="CAPTCHA image" /> : <span className="spinner" />}
              <button type="button" className="btn secondary sm" disabled={busy} onClick={async () => { setBusy(true); setErr(null); try { await loadCaptcha(); } catch (x) { setErr(x); } finally { setBusy(false); } }}>Load a new CAPTCHA</button>
            </div>
            <div className="field"><label htmlFor="cap">CAPTCHA text</label><input id="cap" value={answer} autoComplete="off" autoCapitalize="off" onChange={(e) => setAnswer(e.target.value)} /></div>
            <div className="actions">
              <button className="btn" disabled={busy || answer.trim().length < 3}>{busy ? 'Contacting GST service…' : 'Fetch GST details'}</button>
              <button type="button" className="btn secondary" onClick={cancel}>Back</button>
            </div>
          </form>
        )}

        {step === 2 && d && (
          <form onSubmit={confirm}>
            <div className="record">
              <div className="rh"><span>Taxpayer record (read-only)</span><span className="badge b-verified">Returned by lookup</span></div>
              <dl>
                <dt>GSTIN</dt><dd>{d.gstin}</dd>
                <dt>Legal name</dt><dd>{d.legalName}</dd>
                <dt>Trade name</dt><dd>{d.tradeName || '—'}</dd>
                <dt>GST status</dt><dd>{d.status}</dd>
                <dt>Registration date</dt><dd>{d.registrationDate || '—'}</dd>
                <dt>Constitution</dt><dd>{d.constitution || '—'}</dd>
                <dt>Principal place of business</dt><dd>{d.address || '—'}</dd>
                <dt>Source</dt><dd>{result.source}</dd>
                <dt>Looked up at</dt><dd>{fmtDateTime(result.fetchedAt)}</dd>
              </dl>
            </div>
            {String(d.status).toLowerCase() !== 'active' && <div className="alert warn">This GSTIN is not shown as Active. You can still create the workspace, but check that this is the right company.</div>}
            <h2>Your admin account</h2>
            <div className="row">
              <div className="field"><label htmlFor="on">Your name</label><input id="on" required value={owner.name} onChange={(e) => setOwner({ ...owner, name: e.target.value })} /><FieldError error={err} name="name" /></div>
              <div className="field"><label htmlFor="oe">Work email</label><input id="oe" type="email" autoComplete="username" required value={owner.email} onChange={(e) => setOwner({ ...owner, email: e.target.value })} /><FieldError error={err} name="email" /></div>
            </div>
            <div className="field"><label htmlFor="op">Password</label><input id="op" type="password" autoComplete="new-password" required value={owner.password} onChange={(e) => setOwner({ ...owner, password: e.target.value })} /><div className="muted small">At least 8 characters with a letter and a number.</div><FieldError error={err} name="password" /></div>
            <p className="small">By confirming you state that these details describe your company. Nothing is created until you press the button.</p>
            <div className="actions">
              <button className="btn" disabled={busy}>{busy ? 'Creating workspace…' : 'Confirm and create workspace'}</button>
              <button type="button" className="btn secondary" onClick={cancel} disabled={busy}>Cancel</button>
            </div>
          </form>
        )}
      </div>
    </div></div>
  );
}
