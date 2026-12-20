import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import TaskForm from '../components/TaskForm.jsx';
import { ErrorBox, FieldError, Loading, PriorityBadge, STATUS_LABEL, StatusBadge, fmtDate, fmtDateTime, ROLE_LABEL } from '../components/ui.jsx';

const FIELD = { assignee: 'assignee', dueDate: 'due date', title: 'title', description: 'description', priority: 'priority', status: 'status' };
const describe = (a) => {
  if (a.action === 'created') return `created the task and assigned it to ${a.newValue}`;
  if (a.action === 'commented') return 'added a comment';
  if (a.action === 'reassigned') return `reassigned from ${a.previousValue} to ${a.newValue}`;
  if (a.action === 'status_changed') return `changed status from ${STATUS_LABEL[a.previousValue]} to ${STATUS_LABEL[a.newValue]}`;
  const fmt = (v) => (a.field === 'dueDate' && v ? fmtDate(v) : v || 'empty');
  return `changed ${FIELD[a.field] || a.field}${a.field === 'description' ? '' : ` from ${fmt(a.previousValue)} to ${fmt(a.newValue)}`}`;
};

export default function TaskDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [d, setD] = useState(null); const [err, setErr] = useState(null); const [actErr, setActErr] = useState(null);
  const [edit, setEdit] = useState(false); const [c, setC] = useState({ content: '', evidenceUrl: '' }); const [busy, setBusy] = useState(false);
  const load = useCallback(() => api(`/tasks/${id}`).then(setD).catch(setErr), [id]);
  useEffect(() => { setD(null); setErr(null); load(); }, [load]);

  if (err) return <><ErrorBox error={err}>{err.status === 404 && <> <Link to="/tasks">Back to tasks</Link></>}</ErrorBox></>;
  if (!d) return <Loading />;
  const { task, activity, comments, permissions } = d;
  const isAssignee = task.assignee?._id === user.id;
  const manager = permissions.canEdit;

  const setStatus = async (status) => { setBusy(true); setActErr(null); try { await api(`/tasks/${id}/status`, { method: 'PATCH', body: { status } }); await load(); } catch (x) { setActErr(x); } finally { setBusy(false); } };
  const addComment = async (e) => { e.preventDefault(); setBusy(true); setActErr(null); try { await api(`/tasks/${id}/comments`, { method: 'POST', body: { content: c.content, evidenceUrl: c.evidenceUrl } }); setC({ content: '', evidenceUrl: '' }); await load(); } catch (x) { setActErr(x); } finally { setBusy(false); } };

  return (
    <>
      <p className="small"><Link to="/tasks">← All tasks</Link></p>
      <div className="page-head"><div><h1>{task.title}</h1><div className="actions"><StatusBadge s={task.status} /><PriorityBadge p={task.priority} />{task.overdue && <span className="badge b-overdue">Overdue</span>}</div></div>
        {permissions.canEdit && <button className="btn secondary" onClick={() => setEdit(true)}>Edit task</button>}</div>
      <ErrorBox error={actErr} />
      <div className="detail">
        <div className="grid">
          <section className="card"><h2>Description</h2><p style={{ whiteSpace: 'pre-wrap' }}>{task.description || <span className="muted">No description.</span>}</p></section>

          {permissions.canChangeStatus && (
            <section className="card"><h2>Update status</h2>
              <div className="actions">
                {task.status === 'todo' && <button className="btn" disabled={busy} onClick={() => setStatus('in_progress')}>Start work</button>}
                {task.status === 'in_progress' && <button className="btn" disabled={busy} onClick={() => setStatus('submitted')}>Submit for review</button>}
                {['todo', 'in_progress', 'submitted'].includes(task.status) && (manager || isAssignee) && <button className="btn secondary" disabled={busy} onClick={() => setStatus('completed')}>Mark complete</button>}
                {manager && task.status !== 'todo' && <button className="btn secondary" disabled={busy} onClick={() => setStatus(task.status === 'completed' ? 'in_progress' : 'todo')}>{task.status === 'completed' ? 'Reopen' : 'Move back to To do'}</button>}
                {!manager && task.status === 'submitted' && <button className="btn secondary" disabled={busy} onClick={() => setStatus('in_progress')}>Back to in progress</button>}
              </div>
            </section>
          )}

          <section className="card"><h2>Comments and evidence</h2>
            {comments.length === 0 && <p className="muted">No comments yet.</p>}
            {comments.map((x) => (
              <div className="comment" key={x._id}><b>{x.authorId?.name}</b> <span className="muted small">{fmtDateTime(x.createdAt)}</span>
                <div style={{ whiteSpace: 'pre-wrap' }}>{x.content}</div>
                {x.evidenceUrl && <div className="small">Evidence: <a href={x.evidenceUrl} target="_blank" rel="noopener noreferrer nofollow">{x.evidenceUrl}</a></div>}</div>))}
            <form onSubmit={addComment} noValidate style={{ marginTop: '1rem' }}>
              <div className="field"><label htmlFor="cc">Add a comment</label><textarea id="cc" value={c.content} onChange={(e) => setC({ ...c, content: e.target.value })} /><FieldError error={actErr} name="content" /></div>
              <div className="field"><label htmlFor="ce">Evidence link (optional)</label><input id="ce" type="url" placeholder="https://…" value={c.evidenceUrl} onChange={(e) => setC({ ...c, evidenceUrl: e.target.value })} /><FieldError error={actErr} name="evidenceUrl" /></div>
              <button className="btn" disabled={busy || !c.content.trim()}>Post comment</button>
            </form>
          </section>
        </div>

        <div className="grid">
          <section className="card"><h2>Details</h2>
            <dl className="kv">
              <dt>Assignee</dt><dd>{task.assignee?.name} <span className="muted small">{ROLE_LABEL[task.assignee?.role]}</span></dd>
              <dt>Created by</dt><dd>{task.creator?.name}</dd>
              <dt>Due date</dt><dd>{fmtDate(task.dueDate)}</dd>
              <dt>Created</dt><dd>{fmtDate(task.createdAt)}</dd>
              <dt>Completed</dt><dd>{fmtDate(task.completedAt)}</dd>
            </dl></section>
          <section className="card"><h2>Activity</h2>
            <ul className="timeline">{activity.map((a) => <li key={a._id}><b>{a.actorId?.name}</b> {describe(a)}<div className="muted small">{fmtDateTime(a.createdAt)}</div></li>)}</ul></section>
        </div>
      </div>
      {edit && <TaskForm task={task} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); load(); }} />}
    </>
  );
}
