// Dates are stored as calendar days at UTC midnight, so format them in UTC
// to avoid showing the previous day in timezones west of UTC.
export const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/** ISO string -> 'YYYY-MM-DD' for <input type="date"> */
export const toDateInput = (iso) => (iso ? iso.slice(0, 10) : '');

export const todayInput = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const isPastDay = (iso) => !!iso && toDateInput(iso) < todayInput();
