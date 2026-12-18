import ApplicationCard from './ApplicationCard';

export default function ApplicationList({ items, loading, hasFilters, ...handlers }) {
  if (loading && items.length === 0) return <p className="empty">Loading applications…</p>;

  if (items.length === 0) {
    return (
      <p className="empty">
        {hasFilters ? 'No applications match your filters.' : 'No applications yet. Add your first one!'}
      </p>
    );
  }

  return (
    <div className={`grid ${loading ? 'is-loading' : ''}`}>
      {items.map((a) => (
        <ApplicationCard key={a.id} application={a} {...handlers} />
      ))}
    </div>
  );
}
