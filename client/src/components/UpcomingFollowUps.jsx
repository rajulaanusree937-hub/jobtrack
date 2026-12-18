import { formatDate, toDateInput, todayInput } from '../utils/format';
import { STATUS_LABEL } from '../utils/constants';

const ACTIVE_STATUSES = ['applied', 'interviewing'];

export default function UpcomingFollowUps({ applications }) {
  const today = todayInput();
  const lastDay = new Date(`${today}T00:00:00.000Z`);
  lastDay.setUTCDate(lastDay.getUTCDate() + 7);
  const endDate = lastDay.toISOString().slice(0, 10);

  const upcoming = applications
    .filter((application) => {
      const followUpDate = toDateInput(application.followUpDate);
      return (
        ACTIVE_STATUSES.includes(application.status) &&
        followUpDate >= today &&
        followUpDate <= endDate
      );
    })
    .sort((a, b) => toDateInput(a.followUpDate).localeCompare(toDateInput(b.followUpDate)));

  return (
    <section className="upcoming-follow-ups" aria-labelledby="upcoming-follow-ups-title">
      <h2 id="upcoming-follow-ups-title">Upcoming follow-ups</h2>
      {upcoming.length ? (
        <ul>
          {upcoming.map((application) => (
            <li key={application.id}>
              <span>
                <strong>{application.company}</strong>
                <span className="muted"> · {application.role} · {STATUS_LABEL[application.status]}</span>
              </span>
              <time dateTime={toDateInput(application.followUpDate)}>{formatDate(application.followUpDate)}</time>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No follow-ups in the next 7 days.</p>
      )}
    </section>
  );
}
