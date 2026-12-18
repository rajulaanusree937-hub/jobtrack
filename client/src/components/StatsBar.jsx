import { STATUSES } from '../utils/constants';

export default function StatsBar({ stats, activeStatus, onSelectStatus }) {
  if (!stats) return null;

  return (
    <section className="stats" aria-label="Summary">
      <button
        type="button"
        className={`stat-card ${!activeStatus ? 'active' : ''}`}
        onClick={() => onSelectStatus('')}
      >
        <span className="stat-value">{stats.total}</span>
        <span className="stat-label">Total</span>
      </button>
      {STATUSES.map(({ value, label }) => (
        <button
          type="button"
          key={value}
          className={`stat-card status-${value} ${activeStatus === value ? 'active' : ''}`}
          onClick={() => onSelectStatus(activeStatus === value ? '' : value)}
          aria-pressed={activeStatus === value}
        >
          <span className="stat-value">{stats.byStatus[value]}</span>
          <span className="stat-label">{label}</span>
        </button>
      ))}
      <div className="stat-card stat-info">
        <span className="stat-value">{stats.responseRate}%</span>
        <span className="stat-label">Response rate</span>
      </div>
      <div className="stat-card stat-info">
        <span className="stat-value">{stats.upcomingFollowUps}</span>
        <span className="stat-label">Follow-ups due</span>
      </div>
    </section>
  );
}
