import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { ConfirmDialog, Empty, ErrorBox, FieldError, Loading, Modal, RANK, ROLE_LABEL } from '../components/ui.jsx';

const ROLES = ['manager', 'team_lead', 'employee'];

function EmployeeForm({ person, people, onClose, onSaved }) {
  const [f, setF] = useState({ name: person?.name || '', email: person?.email || '', role: person?.role || 'employee', managerId: person?.managerId || '', department: person?.department || '' });
  const [err, setErr] = useState(null); const [busy, setBusy] = useState(false); const [invite, setInvite] = useState(null);
  const isAdminTarget = person?.role === 'admin';
  // Only people who outrank the chosen role can be a reporting manager (server enforces this too).
  const managers = people.filter((u) => u.active && u.id !== person?.id && RANK[u.role] > RANK[f.role]);

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      if (person) {
        const body = { name: f.name, department: f.department, ...(isAdminTarget ? {} : { role: f.role, managerId: f.managerId || null }) };
        await api(`/employees/${person.id}`, { method: 'PATCH', body }); onSaved();
      } else {
        const d = await api('/employees', { method: 'POST', body: { name: f.name, email: f.email, role: f.role, department: f.department, managerId: f.managerId || null } });
        setInvite(d);
      }
    } catch (x) { setErr(x); } finally { setBusy(false); }
  };

  if (invite) return (
    <Modal title="Employee added" onClose={onSaved}>
      <div className="alert ok" role="status">{invite.emailSent ? `An invitation email was sent to ${invite.employee.email}.` : 'Email is not configured on this server, so no email was sent. Share the link below with the employee yourself.'}</div>
      <label htmlFor="il">Invitation link (valid 7 days, shown only now)</label>
      <input id="il" readOnly value={invite.inviteLink} onFocus={(e) => e.target.select()} />
      <div className="actions" style={{ marginTop: '.9rem' }}>
        <button className="btn" onClick={() => navigator.clipboard?.writeText(invite.inviteLink)}>Copy link</button>
        <button className="btn secondary" onClick={onSaved}>Done</button>
      </div>
    </Modal>
  );
  return (
    <Modal title={person ? `Edit ${person.name}` : 'Add employee'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <ErrorBox error={err} />
        <div className="field"><label htmlFor="en">Full name</label><input id="en" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /><FieldError error={err} name="name" /></div>
        {!person && <div className="field"><label htmlFor="ee">Work email</label><input id="ee" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /><FieldError error={err} name="email" /></div>}
        {!isAdminTarget && (
          <div className="row">
            <div className="field"><label htmlFor="er">Role</label><select id="er" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value, managerId: '' })}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></div>
            <div className="field"><label htmlFor="em">Reports to</label><select id="em" value={f.managerId} onChange={(e) => setF({ ...f, managerId: e.target.value })}><option value="">Company admin (directly)</option>{managers.map((m) => <option key={m.id} value={m.id}>{m.name} ({ROLE_LABEL[m.role]})</option>)}</select></div>
          </div>)}
        <div className="field"><label htmlFor="ed">Department / team</label><input id="ed" value={f.department} onChange={(e) => setF({ ...f, department: e.target.value })} /></div>
        <div className="actions"><button className="btn" disabled={busy}>{busy ? 'Saving…' : person ? 'Save changes' : 'Add and create invite'}</button><button type="button" className="btn secondary" onClick={onClose}>Cancel</button></div>
      </form>
    </Modal>
  );
}

export default function Employees() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [people, setPeople] = useState(null); const [err, setErr] = useState(null);
  const [form, setForm] = useState(null); // null | 'new' | person
  const [confirm, setConfirm] = useState(null); const [busy, setBusy] = useState(false); const [note, setNote] = useState(null);
  const load = useCallback(() => api('/employees').then((d) => setPeople(d.items)).catch(setErr), []);
  useEffect(() => { load(); }, [load]);
  if (err && !people) return <ErrorBox error={err} />;
  if (!people) return <Loading />;
  const nameOf = (id) => people.find((p) => p.id === id)?.name || (id ? '—' : 'Company admin');

  const act = async (fn) => { setBusy(true); setErr(null); try { await fn(); setConfirm(null); await load(); } catch (x) { setErr(x); setConfirm(null); } finally { setBusy(false); } };
  const resend = (p) => act(async () => { const d = await api(`/employees/${p.id}/resend-invite`, { method: 'POST' }); setNote(`Invite link for ${p.name}: ${d.inviteLink}`); });

  return (
    <>
      <div className="page-head"><div><h1>{isAdmin ? 'Employees' : 'My team'}</h1><div className="muted">{isAdmin ? 'Add people, set roles and reporting lines.' : 'People who report to you, directly or indirectly.'}</div></div>{isAdmin && <button className="btn" onClick={() => setForm('new')}>Add employee</button>}</div>
      <ErrorBox error={err} />
      {note && <div className="alert info" role="status" style={{ wordBreak: 'break-all' }}>{note}</div>}
      {people.length === 0 ? <div className="card"><Empty title="No employees yet"><p>Add your first employee to start assigning work.</p></Empty></div> : (
        <div className="table-wrap"><table className="stack">
          <thead><tr><th>Name</th><th>Role</th><th>Reports to</th><th>Department</th><th>Status</th>{isAdmin && <th>Actions</th>}</tr></thead>
          <tbody>{people.map((p) => (
            <tr key={p.id}>
              <td className="cell-title"><b>{p.name}</b><div className="muted small">{p.email}</div></td>
              <td data-label="Role">{ROLE_LABEL[p.role]}</td><td data-label="Reports to">{p.role === 'admin' ? '—' : nameOf(p.managerId)}</td><td data-label="Department">{p.department || '—'}</td>
              <td data-label="Status">{!p.active ? <span className="badge b-inactive">Deactivated</span> : p.status === 'invited' ? <span className="badge b-invited">Invite pending</span> : <span className="badge b-completed">Active</span>}</td>
              {isAdmin && <td data-label="Actions"><div className="actions">
                <button className="btn secondary sm" onClick={() => setForm(p)}>Edit</button>
                {p.active && p.status === 'invited' && <button className="btn secondary sm" onClick={() => resend(p)} disabled={busy}>New invite link</button>}
                {p.role !== 'admin' && (p.active ? <button className="btn secondary sm" onClick={() => setConfirm(p)}>Deactivate</button> : <button className="btn secondary sm" onClick={() => act(() => api(`/employees/${p.id}/reactivate`, { method: 'POST' }))}>Reactivate</button>)}
              </div></td>}
            </tr>))}</tbody>
        </table></div>
      )}
      {form && <EmployeeForm person={form === 'new' ? null : form} people={people} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />}
      {confirm && <ConfirmDialog danger title={`Deactivate ${confirm.name}?`} confirmLabel="Deactivate" busy={busy} onCancel={() => setConfirm(null)}
        message="They will be signed out and unable to sign in. Anyone who reports to them moves up to their manager. Their existing tasks stay in place. You can reactivate them later." onConfirm={() => act(() => api(`/employees/${confirm.id}/deactivate`, { method: 'POST' }))} />}
    </>
  );
}
