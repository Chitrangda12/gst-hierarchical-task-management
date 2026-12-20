
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { ErrorBox, Loading, ROLE_LABEL } from '../components/ui.jsx';

const Stat = ({ n, label, tone, to }) => (
  <Link
    to={to}
    style={{ textDecoration: 'none', color: 'inherit' }}
    className={`card stat ${tone}`}
  >
    <b>{n}</b>
    <span>{label}</span>
  </Link>
);

export default function Dashboard() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    api('/dashboard').then(setD).catch(setErr);
  }, []);

  if (err) return <ErrorBox error={err} />;
  if (!d) return <Loading />;

  const m = d.mine;
  const t = d.team;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Hello, {user.name.split(' ')[0]}</h1>
          <div className="muted">{ROLE_LABEL[user.role]} dashboard</div>
        </div>

        {user.role !== 'employee' && (
          <Link className="btn" to="/tasks?new=1">
            New task
          </Link>
        )}
      </div>

      <h2>My work</h2>

      <div className="grid stats" style={{ marginBottom: '1.5rem' }}>
        <Stat n={m.assigned} label="Assigned to me (open)" tone="info" to="/tasks?view=assigned" />
        <Stat n={m.created} label="Created by me" tone="" to="/tasks?view=created" />
        <Stat n={m.overdue} label="Overdue" tone="danger" to="/tasks?view=overdue" />
        <Stat n={m.inProgress} label="In progress" tone="warn" to="/tasks?view=assigned&status=in_progress" />
        <Stat n={m.completed} label="Completed" tone="ok" to="/tasks?view=assigned&status=completed" />
      </div>

      {t && (
        <>
          <h2>{user.role === 'admin' ? 'Company progress' : 'Team progress'}</h2>

          <div className="card" style={{ marginBottom: '1rem' }}>
            <div className="actions" style={{ justifyContent: 'space-between' }}>
              <b>{t.progressPercent}% complete</b>
              <span className="muted small">
                {t.completed} of {t.total} tasks
              </span>
            </div>

            <div
              className="bar"
              role="progressbar"
              aria-valuenow={t.progressPercent}
              aria-valuemin="0"
              aria-valuemax="100"
              aria-label="Completion progress"
              style={{ margin: '.5rem 0 .75rem' }}
            >
              <i style={{ width: `${t.progressPercent}%` }} />
            </div>

            <div className="actions small">
              <span>Open: <b>{t.open}</b></span>
              <span>In progress: <b>{t.inProgress}</b></span>
              <span>Awaiting review: <b>{t.submitted}</b></span>
              <span style={{ color: 'var(--danger)' }}>
                Overdue: <b>{t.overdue}</b>
              </span>
            </div>
          </div>

          <h3>Workload by person</h3>

          {t.workload.length === 0 ? (
            <div className="card empty">
              No tasks in your scope yet. Create one to see workload here.
            </div>
          ) : (
            <div className="table-wrap">
              <table className="stack">
                <thead>
                  <tr>
                    <th>Person</th>
                    <th>Designation</th>
                    <th>Open</th>
                    <th>Submitted</th>
                    <th>Overdue</th>
                    <th>Completed</th>
                  </tr>
                </thead>

                <tbody>
                  {t.workload.map((w) => (
                    <tr key={w.userId}>
                      <td className="cell-title">
                        <Link
                          className="title"
                          to={`/tasks?assigneeId=${w.userId}`}
                        >
                          {w.name.split(' ')[0]}
                        </Link>
                      </td>

                      <td>{ROLE_LABEL[w.role]}</td>

                      <td data-label="Open">{w.open}</td>

                      <td data-label="Submitted">{w.submitted}</td>

                      <td
                        data-label="Overdue"
                        style={
                          w.overdue
                            ? { color: 'var(--danger)', fontWeight: 700 }
                            : null
                        }
                      >
                        {w.overdue}
                      </td>

                      <td data-label="Completed">{w.completed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
