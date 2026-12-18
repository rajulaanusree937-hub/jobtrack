const ONE_DAY_MS = 86_400_000;

/**
 * Follow-up dates are stored as calendar days at UTC midnight (what a
 * 'YYYY-MM-DD' form value parses to). This returns "today" in the given
 * timezone in that same representation, so the two can be compared directly.
 */
function calendarDay(now = new Date(), timeZone = 'UTC') {
  // en-CA formats as YYYY-MM-DD
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return new Date(`${ymd}T00:00:00.000Z`);
}

const addDays = (date, days) => new Date(date.getTime() + days * ONE_DAY_MS);

module.exports = { ONE_DAY_MS, calendarDay, addDays };
