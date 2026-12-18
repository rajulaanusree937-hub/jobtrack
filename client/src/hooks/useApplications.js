import { useCallback, useEffect, useState } from 'react';
import { applicationsApi } from '../api/client';

/**
 * Loads the filtered application list and dashboard stats.
 * Re-fetches whenever `query` changes; in-flight requests are aborted so a
 * slow earlier response can never overwrite a newer one.
 */
export default function useApplications(query) {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const { status, search, sort, page, limit } = query;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    Promise.all([
      applicationsApi.list({ status, search, sort, page, limit }, controller.signal),
      applicationsApi.stats(controller.signal),
    ])
      .then(([list, statsRes]) => {
        setItems(list.data);
        setPagination(list.pagination);
        setStats(statsRes.data);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [status, search, sort, page, limit, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  return { items, pagination, stats, loading, error, reload };
}
