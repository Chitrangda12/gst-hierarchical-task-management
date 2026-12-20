import { useEffect, useRef } from 'react';

export const STATUS_LABEL = { todo: 'To do', in_progress: 'In progress', submitted: 'Submitted for review', completed: 'Completed' };
export const PRIORITY_LABEL = { low: 'Low', medium: 'Medium', high: 'High', urgent: 'Urgent' };
export const ROLE_LABEL = { admin: 'Admin', manager: 'Manager', team_lead: 'Team lead', employee: 'Employee' };
export const RANK = { employee: 1, team_lead: 2, manager: 3, admin: 4 };

export const StatusBadge = ({ s }) => <span className={`badge b-${s}`}>{STATUS_LABEL[s]}</span>;
export const PriorityBadge = ({ p }) => <span className={`badge p-${p}`}>{PRIORITY_LABEL[p]}</span>;
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
export const toInputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export const Loading = ({ text = 'Loading…' }) => <div className="loading" role="status"><span className="spinner" aria-hidden="true" /> {text}</div>;
export const ErrorBox = ({ error, children }) => error ? <div className="alert error" role="alert">{error.message || String(error)}{children}</div> : null;
export const Empty = ({ title, children }) => <div className="empty"><h3>{title}</h3>{children}</div>;

export function FieldError({ error, name }) {
  const f = error?.details?.fields?.find((x) => x.path === name || x.path.endsWith('.' + name));
  return f ? <div className="err" role="alert">{f.message}</div> : null;
}

// Accessible modal: Esc closes, focus moves inside, focus returns to the opener.
export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = 'Confirm', danger, onConfirm, onCancel, busy }) {
  return (
    <Modal title={title} onClose={onCancel}>
      <p>{message}</p>
      <div className="actions">
        <button className={`btn ${danger ? 'danger' : ''}`} onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
        <button className="btn secondary" onClick={onCancel}>Cancel</button>
      </div>
    </Modal>
  );
}
