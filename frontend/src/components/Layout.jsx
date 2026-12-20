
import { useCallback, useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { api } from '../api';
import { fmtDateTime } from './ui.jsx';

function Bell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ items: [], unread: 0 });
  const nav = useNavigate();

  const load = useCallback(
    () => api('/notifications').then(setData).catch(() => {}),
    []
  );

  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [load]);

  const openItem = async (n) => {
    if (!n.read) {
      await api(`/notifications/${n._id}/read`, {
        method: 'PATCH',
      }).catch(() => {});
    }

    setOpen(false);
    load();

    if (n.taskId) nav(`/tasks/${n.taskId}`);
  };

  const readAll = async () => {
    await api('/notifications/read-all', { method: 'POST' });
    load();
  };

  return (
    <div style={{ position: 'relative' }}>
      <button
        className="btn secondary sm"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => {
          setOpen(!open);
          if (!open) load();
        }}
      >
        Notifications
        {data.unread > 0 && (
          <span
            className="badge b-overdue"
            aria-label={`${data.unread} unread`}
          >
            {data.unread}
          </span>
        )}
      </button>

      {open && (
        <div className="dropdown" role="region" aria-label="Notifications">
          <div className="item actions" style={{ justifyContent: 'space-between' }}>
            <b>Notifications</b>

            {data.unread > 0 && (
              <button className="btn sm ghost" onClick={readAll}>
                Mark all read
              </button>
            )}
          </div>

          {data.items.length === 0 && (
            <div className="item muted">
              Nothing yet. You will see new assignments and updates here.
            </div>
          )}

          {data.items.map((n) => (
            <button
              key={n._id}
              className={`item ${n.read ? '' : 'unread'}`}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                background: 'none',
                border: 0,
                borderBottom: '1px solid var(--line)',
                font: 'inherit',
                cursor: 'pointer',
              }}
              onClick={() => openItem(n)}
            >
              {n.message}
              <div className="muted small">
                {fmtDateTime(n.createdAt)}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Layout({ children }) {
  const { user, company, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();

  useEffect(() => setOpen(false), [loc.pathname]);

  const canSeeTeam = user.role !== 'employee';

  return (
    <div className="shell">
      {open && (
        <div className="scrim" onClick={() => setOpen(false)} />
      )}

      <aside
        className={`sidebar ${open ? 'open' : ''}`}
        aria-label="Main navigation"
      >
        <div className="brand">
          GST Task Manager
          <small>
            {company?.displayName ||
              company?.tradeName ||
              company?.legalName}
          </small>
        </div>

        <nav className="nav">
          <NavLink to="/" end>
            Dashboard
          </NavLink>

          <NavLink to="/tasks">
            Tasks
          </NavLink>

          {canSeeTeam && (
            <NavLink to="/employees">
              {user.role === 'admin' ? 'Employees' : 'My team'}
            </NavLink>
          )}

          <NavLink to="/company">
            Company
          </NavLink>
        </nav>

        <div className="me">
          <b style={{ color: '#fff' }}>{user.name}</b>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="spacer" />

          <Bell />

          <button className="btn secondary sm" onClick={logout}>
            Sign out
          </button>
        </header>

        <main className="content">{children}</main>
      </div>
    </div>
  );
}
