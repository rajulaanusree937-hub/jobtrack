import { useCallback, useEffect, useState } from 'react';
import { applicationsApi } from '../api/client';
import { todayInput } from '../utils/format';

const UPCOMING_DAYS = 7;

// 'YYYY-MM-DD' for today and today + UPCOMING_DAYS, in the user's local calendar.
function upcomingRange() {
  const from = todayInput();
  const to = new Date(`${from}T00:00:00.000Z`);
  to.setUTCDate(to.getUTCDate() + UPCOMING_DAYS);
  return { from, to: to.toISOString().slice(0, 10) };
}

/**
 * Loads the filtered application list and dashboard stats.
 * Re-fetches whenever `query` changes; in-flight requests are aborted so a
 * slow earlier response can never overwrite a newer one.
 */
export default function useApplications(query) {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [stats, setStats] = useState(null);
  const [upcoming, setUpcoming] = useState([]);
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
      // Fetched separately so the panel ignores search, filters and pagination.
      applicationsApi.upcoming(upcomingRange(), controller.signal),
    ])
      .then(([list, statsRes, upcomingRes]) => {
        setItems(list.data);
        setPagination(list.pagination);
        setStats(statsRes.data);
        setUpcoming(upcomingRes.data);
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

  return { items, pagination, stats, upcoming, loading, error, reload };
}
