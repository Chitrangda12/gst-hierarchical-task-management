import { useEffect, useState } from 'react';
import { api } from '../api';
import { ErrorBox, FieldError, Modal, PRIORITY_LABEL, ROLE_LABEL, toInputDate } from './ui.jsx';

// Create or edit a task. The assignee list comes from /employees, which the server already limits to
// "me + my downstream reports" (or everyone for admin) – and the server re-checks the choice on save.
export default function TaskForm({ task, onClose, onSaved }) {
  const [people, setPeople] = useState([]);
  const [f, setF] = useState({
    title: task?.title || '', description: task?.description || '', priority: task?.priority || 'medium',
    dueDate: toInputDate(task?.dueDate), assigneeId: task?.assignee?._id || '',
  });
  const [err, setErr] = useState(null); const [busy, setBusy] = useState(false);
  useEffect(() => { api('/employees').then((d) => setPeople(d.items.filter((u) => u.active))).catch(setErr); }, []);

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      const body = { title: f.title, description: f.description, priority: f.priority, dueDate: f.dueDate || null, assigneeId: f.assigneeId };
      const d = task ? await api(`/tasks/${task.id}`, { method: 'PATCH', body }) : await api('/tasks', { method: 'POST', body });
      onSaved(d.task);
    } catch (x) { setErr(x); } finally { setBusy(false); }
  };
  return (
    <Modal title={task ? 'Edit task' : 'New task'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <ErrorBox error={err} />
        <div className="field"><label htmlFor="tt">Title</label><input id="tt" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={160} required /><FieldError error={err} name="title" /></div>
        <div className="field"><label htmlFor="td">Description</label><textarea id="td" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        <div className="field"><label htmlFor="ta">Assign to</label>
          <select id="ta" value={f.assigneeId} onChange={(e) => setF({ ...f, assigneeId: e.target.value })} required>
            <option value="">Choose a person…</option>
            {people.map((u) => <option key={u.id} value={u.id}>{u.name} ({ROLE_LABEL[u.role]})</option>)}
          </select><FieldError error={err} name="assigneeId" /></div>
        <div className="row">
          <div className="field"><label htmlFor="tp">Priority</label><select id="tp" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>{Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div className="field"><label htmlFor="tdue">Due date</label><input id="tdue" type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /><FieldError error={err} name="dueDate" /></div>
        </div>
        <div className="actions"><button className="btn" disabled={busy}>{busy ? 'Saving…' : task ? 'Save changes' : 'Create task'}</button><button type="button" className="btn secondary" onClick={onClose}>Cancel</button></div>
      </form>
    </Modal>
  );
}
