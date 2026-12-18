import { useCallback, useState } from 'react';
import { applicationsApi } from '../api/client';
import useApplications from '../hooks/useApplications';
import useDebounce from '../hooks/useDebounce';
import StatsBar from './StatsBar';
import UpcomingFollowUps from './UpcomingFollowUps';
import Filters, { DEFAULT_FILTERS } from './Filters';
import ApplicationList from './ApplicationList';
import ApplicationForm from './ApplicationForm';
import Pagination from './Pagination';
import Modal from './Modal';
import Toast from './Toast';
import UserMenu from './UserMenu';
import { PAGE_SIZE } from '../utils/constants';
import { todayInput } from '../utils/format';

export default function Dashboard() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // null = closed, {} = new, application = edit
  const [toast, setToast] = useState(null);

  const debouncedSearch = useDebounce(filters.search);
  const { items, pagination, stats, upcoming, loading, error, reload } = useApplications({
    ...filters,
    search: debouncedSearch,
    page,
    limit: PAGE_SIZE,
  });

  const notify = (message, type = 'success') => setToast({ message, type });
  const dismissToast = useCallback(() => setToast(null), []);
  const closeModal = useCallback(() => setEditing(null), []);

  const updateFilters = (patch) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };

  const handleSave = async (payload) => {
    if (editing?.id) {
      await applicationsApi.update(editing.id, payload);
      notify('Application updated');
    } else {
      await applicationsApi.create(payload);
      notify('Application added');
    }
    setEditing(null);
    reload();
  };

  const handleStatusChange = async (app, status) => {
    const patch = { status };
    if (status !== 'wishlist' && !app.appliedDate) patch.appliedDate = todayInput();
    try {
      await applicationsApi.update(app.id, patch);
      notify(`Moved ${app.company} to ${status}`);
      reload();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDelete = async (app) => {
    if (!window.confirm(`Delete your application to ${app.company} (${app.role})?`)) return;
    try {
      await applicationsApi.remove(app.id);
      notify('Application deleted');
      // Step back a page if we just removed the last item on this one.
      if (items.length === 1 && page > 1) setPage(page - 1);
      else reload();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const hasFilters = Boolean(filters.search || filters.status);

  return (
    <div className="container">
      <header className="app-header">
        <div>
          <h1>JobTrack</h1>
          <p className="muted">Keep every internship application, deadline and follow-up in one place.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-primary" onClick={() => setEditing({})}>
            + New application
          </button>
          <UserMenu notify={notify} />
        </div>
      </header>

      <StatsBar stats={stats} activeStatus={filters.status} onSelectStatus={(status) => updateFilters({ status })} />

      <UpcomingFollowUps applications={upcoming} />

      <Filters {...filters} onChange={updateFilters} />

      {error ? (
        <div className="error-panel" role="alert">
          <p>{error.message}</p>
          <button type="button" className="btn btn-secondary" onClick={reload}>Retry</button>
        </div>
      ) : (
        <>
          <ApplicationList
            items={items}
            loading={loading}
            hasFilters={hasFilters}
            onEdit={setEditing}
            onDelete={handleDelete}
            onStatusChange={handleStatusChange}
          />
          <Pagination page={pagination.page} pages={pagination.pages} onPageChange={setPage} />
        </>
      )}

      {editing && (
        <Modal title={editing.id ? 'Edit application' : 'New application'} onClose={closeModal}>
          <ApplicationForm initial={editing.id ? editing : null} onSubmit={handleSave} onCancel={closeModal} />
        </Modal>
      )}

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
