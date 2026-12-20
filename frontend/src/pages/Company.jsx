import { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { ErrorBox, fmtDateTime } from '../components/ui.jsx';

export default function Company() {
  const { company, user, refreshCompany } = useAuth();
  const [name, setName] = useState(company.displayName || ''); const [err, setErr] = useState(null); const [ok, setOk] = useState(false); const [busy, setBusy] = useState(false);
  const v = company.gstVerification || {};
  const save = async (e) => { e.preventDefault(); setBusy(true); setErr(null); setOk(false); try { await api('/company', { method: 'PATCH', body: { displayName: name } }); await refreshCompany(); setOk(true); } catch (x) { setErr(x); } finally { setBusy(false); } };
  return (
    <>
      <div className="page-head"><h1>Company</h1></div>
      {!v.verified && <div className="alert warn" role="alert"><b>Demo workspace.</b> This company was created by the seed script and was not verified against GST data.</div>}
      <div className="record">
        <div className="rh"><span>GST registration details (read-only)</span><span className={`badge ${v.verified ? 'b-verified' : 'b-unverified'}`}>{v.verified ? 'Verified by lookup' : 'Not verified'}</span></div>
        <dl>
          <dt>GSTIN</dt><dd>{company.gstin}</dd>
          <dt>Legal name</dt><dd>{company.legalName}</dd>
          <dt>Trade name</dt><dd>{company.tradeName || '—'}</dd>
          <dt>GST status</dt><dd>{company.gstStatus || '—'}</dd>
          <dt>Registration date</dt><dd>{company.registrationDate || '—'}</dd>
          <dt>Constitution</dt><dd>{company.constitution || '—'}</dd>
          <dt>Principal place of business</dt><dd>{company.address || '—'}</dd>
          <dt>Lookup source</dt><dd>{v.source}</dd>
          <dt>Looked up at</dt><dd>{fmtDateTime(v.lookedUpAt)}</dd>
        </dl>
      </div>
      {user.role === 'admin' && (
        <form className="card" onSubmit={save}>
          <h2>Workspace name</h2><p className="muted small">Shown in the sidebar. GST details above cannot be edited.</p>
          <ErrorBox error={err} />{ok && <div className="alert ok" role="status">Saved.</div>}
          <div className="field"><label htmlFor="dn">Display name</label><input id="dn" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></div>
          <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save name'}</button>
        </form>
      )}
    </>
  );
}
