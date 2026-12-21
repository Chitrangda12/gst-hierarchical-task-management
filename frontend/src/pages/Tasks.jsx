import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, qs } from '../api';
import { useAuth } from '../auth.jsx';
import TaskForm from '../components/TaskForm.jsx';
import { Empty, ErrorBox, Loading, PRIORITY_LABEL, PriorityBadge, STATUS_LABEL, StatusBadge, fmtDate } from '../components/ui.jsx';

const VIEWS = [['all', 'All visible'], ['assigned', 'Assigned to me'], ['created', 'Created by me'], ['team', 'My team'], ['overdue', 'Overdue']];

export default function Tasks() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const [data, setData] = useState(null); const [err, setErr] = useState(null);
  const [showNew, setShowNew] = useState(sp.get('new') === '1');
  const [q, setQ] = useState(sp.get('q') || '');
  const p = { view: sp.get('view') || 'all', status: sp.get('status') || '', priority: sp.get('priority') || '', assigneeId: sp.get('assigneeId') || '', q: sp.get('q') || '', sort: sp.get('sort') || 'createdAt', order: sp.get('order') || 'desc', page: Number(sp.get('page')) || 1 };
  const canCreate = user.role !== 'employee';
  const [calendar, setCalendar] = useState(false);
  const exportCsv = async () => {
    const base = import.meta.env.VITE_API_URL || '/api';
    const response = await fetch(base + '/tasks/export.csv' + qs(p), { credentials: 'include', headers: { 'X-Requested-By': 'gst-task-app' } });
    if (!response.ok) { setErr(new Error('Could not export tasks. Please try again.')); return; }
    const blob = await response.blob(); const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = 'tasks-export.csv'; link.click(); URL.revokeObjectURL(url);
  };

  const load = useCallback(() => { setData(null); setErr(null); api('/tasks' + qs(p)).then(setData).catch(setErr); }, [sp]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load]);
  const set = (patch) => { const n = { ...p, page: 1, ...patch }; const out = {}; Object.entries(n).forEach(([k, v]) => { if (v && !(k === 'view' && v === 'all') && !(k === 'sort' && v === 'createdAt') && !(k === 'order' && v === 'desc') && !(k === 'page' && v === 1)) out[k] = v; }); setSp(out); };
  const views = VIEWS.filter(([k]) => k !== 'team' || canCreate);

  return (
    <>
      <div className="page-head"><h1>Tasks</h1><div className="actions"><button className="btn secondary" onClick={exportCsv}>Export CSV</button><button className="btn secondary" onClick={() => setCalendar((v) => !v)}>{calendar ? 'Table view' : 'Calendar view'}</button>{canCreate && <button className="btn" onClick={() => setShowNew(true)}>New task</button>}</div></div>
      <div className="tabs" role="group" aria-label="Task views">{views.map(([k, l]) => <button key={k} className="tab" aria-pressed={p.view === k} onClick={() => set({ view: k })}>{l}</button>)}</div>
      <form className="filters" role="search" onSubmit={(e) => { e.preventDefault(); set({ q }); }}>
        <div><label className="sr-only" htmlFor="q">Search titles</label><input id="q" type="search" placeholder="Search task titles" value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => q !== p.q && set({ q })} /></div>
        <div><label className="sr-only" htmlFor="fs">Status</label><select id="fs" value={p.status} onChange={(e) => set({ status: e.target.value })}><option value="">All statuses</option>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div><label className="sr-only" htmlFor="fp">Priority</label><select id="fp" value={p.priority} onChange={(e) => set({ priority: e.target.value })}><option value="">All priorities</option>{Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div><label className="sr-only" htmlFor="fo">Sort</label><select id="fo" value={`${p.sort}:${p.order}`} onChange={(e) => { const [sort, order] = e.target.value.split(':'); set({ sort, order }); }}>
          <option value="createdAt:desc">Newest first</option><option value="dueDate:asc">Due soonest</option><option value="dueDate:desc">Due latest</option><option value="title:asc">Title A–Z</option><option value="updatedAt:desc">Recently updated</option></select></div>
      </form>
      {p.assigneeId && <div className="alert info">Filtered to one person. <button className="btn sm ghost" onClick={() => set({ assigneeId: '' })}>Clear</button></div>}
      <ErrorBox error={err} />
      {!data && !err && <Loading />}
      {data && (data.items.length === 0 ? (
        <div className="card"><Empty title="No tasks match">{canCreate ? <p>Try clearing filters, or create the first task for your team.</p> : <p>Tasks assigned to you will appear here.</p>}</Empty></div>
      ) : (
        <>
          {calendar ? (
            <div className="grid cards">
              {Object.entries(data.items.reduce((groups, task) => {
                const day = task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No due date';
                (groups[day] ||= []).push(task); return groups;
              }, {})).map(([day, tasks]) => <section className="card" key={day}><h3>{day}</h3>{tasks.map((t) => <div className="calendar-task" key={t.id}><Link className="title" to={`/tasks/${t.id}`}>{t.title}</Link><div className="muted small">{t.assignee?.name} · {STATUS_LABEL[t.status]}</div></div>)}</section>)}
            </div>
          ) : (
            <div className="table-wrap"><table className="stack">
              <thead><tr><th>Task</th><th>Assignee</th><th>Status</th><th>Priority</th><th>Due</th></tr></thead>
              <tbody>{data.items.map((t) => (
                <tr key={t.id}>
                  <td className="cell-title"><Link className="title" to={`/tasks/${t.id}`}>{t.title}</Link><div className="muted small">Created by {t.creator?.name}</div></td>
                  <td data-label="Assignee">{t.assignee?.name}</td>
                  <td data-label="Status"><StatusBadge s={t.status} /></td>
                  <td data-label="Priority"><PriorityBadge p={t.priority} /></td>
                  <td data-label="Due">{fmtDate(t.dueDate)} {t.overdue && <span className="badge b-overdue">Overdue</span>}</td>
                </tr>))}</tbody>
            </table></div>
          )}
          <nav className="pager" aria-label="Pagination">
            <button className="btn secondary sm" disabled={data.page <= 1} onClick={() => setSp({ ...Object.fromEntries(sp), page: data.page - 1 })}>Previous</button>
            <span className="muted small">Page {data.page} of {data.pages} · {data.total} tasks</span>
            <button className="btn secondary sm" disabled={data.page >= data.pages} onClick={() => setSp({ ...Object.fromEntries(sp), page: data.page + 1 })}>Next</button>
          </nav>
        </>
      ))}
      {showNew && <TaskForm onClose={() => { setShowNew(false); if (sp.get('new')) { sp.delete('new'); setSp(sp); } }} onSaved={(t) => nav(`/tasks/${t.id}`)} />}
    </>
  );
}
