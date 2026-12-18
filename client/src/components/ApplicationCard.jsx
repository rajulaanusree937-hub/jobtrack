import StatusBadge from './StatusBadge';
import { formatDate, isPastDay } from '../utils/format';
import { STATUSES } from '../utils/constants';

export default function ApplicationCard({ application: a, onEdit, onDelete, onStatusChange }) {
  const followUpOverdue =
    a.followUpDate && isPastDay(a.followUpDate) && ['applied', 'interviewing'].includes(a.status);

  return (
    <article className="card">
      <header className="card-header">
        <div>
          <h3>{a.role}</h3>
          <p className="company">
            {a.company}
            {a.location && <span className="muted"> · {a.location}</span>}
            {a.jobUrl && (
              <>
                {' · '}
                <a href={a.jobUrl} target="_blank" rel="noopener noreferrer">
                  Job posting ↗
                </a>
              </>
            )}
          </p>
        </div>
        <StatusBadge status={a.status} />
      </header>

      <dl className="card-meta">
        <div>
          <dt>Applied</dt>
          <dd>{formatDate(a.appliedDate)}</dd>
        </div>
        <div>
          <dt>Follow up</dt>
          <dd className={followUpOverdue ? 'overdue' : ''}>
            {formatDate(a.followUpDate)}
            {followUpOverdue && ' (overdue)'}
          </dd>
        </div>
        {a.salary != null && (
          <div>
            <dt>Stipend</dt>
            <dd>{a.salary.toLocaleString()}</dd>
          </div>
        )}
      </dl>

      {a.notes && <p className="notes">{a.notes}</p>}

      <footer className="card-actions">
        <select
          value={a.status}
          onChange={(e) => onStatusChange(a, e.target.value)}
          aria-label={`Change status for ${a.company}`}
        >
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        <button type="button" className="btn btn-secondary" onClick={() => onEdit(a)}>Edit</button>
        <button type="button" className="btn btn-danger" onClick={() => onDelete(a)}>Delete</button>
      </footer>
    </article>
  );
}
