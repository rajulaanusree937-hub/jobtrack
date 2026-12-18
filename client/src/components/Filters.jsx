import { DEFAULT_SORT, SORT_OPTIONS, STATUSES } from '../utils/constants';

export const DEFAULT_FILTERS = { search: '', status: '', sort: DEFAULT_SORT };

export default function Filters({ search, status, sort, onChange }) {
  const hasActiveFilter = Boolean(search) || Boolean(status) || sort !== DEFAULT_SORT;

  return (
    <div className="filters">
      <input
        type="search"
        placeholder="Search company, role or location…"
        value={search}
        onChange={(e) => onChange({ search: e.target.value })}
        aria-label="Search applications"
      />
      <select value={status} onChange={(e) => onChange({ status: e.target.value })} aria-label="Filter by status">
        <option value="">All statuses</option>
        {STATUSES.map((s) => (
          <option key={s.value} value={s.value}>{s.label}</option>
        ))}
      </select>
      <select value={sort} onChange={(e) => onChange({ sort: e.target.value })} aria-label="Sort by">
        {SORT_OPTIONS.map((s) => (
          <option key={s.value} value={s.value}>{s.label}</option>
        ))}
      </select>
      {hasActiveFilter && (
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onChange(DEFAULT_FILTERS)}
        >
          Clear filters
        </button>
      )}
    </div>
  );
}
