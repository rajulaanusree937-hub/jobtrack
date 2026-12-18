const Application = require('../models/Application');
const User = require('../models/User');
const { sendMail } = require('./mailer');
const { calendarDay, addDays } = require('../utils/dates');

// Only chase applications that are still waiting on a reply.
const ACTIVE_STATUSES = ['applied', 'interviewing'];

const KINDS = {
  'day-before': { label: 'Tomorrow', offsetDays: 1 },
  'day-of': { label: 'Today', offsetDays: 0 },
};

const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function buildEmail(user, items) {
  const appUrl = process.env.APP_URL || 'http://localhost:5173';
  const subject =
    items.length === 1
      ? `Follow-up reminder: ${items[0].app.company} (${KINDS[items[0].kind].label.toLowerCase()})`
      : `You have ${items.length} follow-ups coming up`;

  const lines = items.map(
    ({ app, kind }) => `- ${KINDS[kind].label}: ${app.role} at ${app.company} (${app.status})`
  );
  const text = [
    `Hi ${user.name},`,
    '',
    'These job applications are due for a follow-up:',
    ...lines,
    '',
    `Open JobTrack: ${appUrl}`,
    '',
    'You can turn off reminder emails in JobTrack at any time.',
  ].join('\n');

  const rows = items
    .map(
      ({ app, kind }) =>
        `<tr><td style="padding:6px 12px"><b>${KINDS[kind].label}</b></td>` +
        `<td style="padding:6px 12px">${escapeHtml(app.role)} at <b>${escapeHtml(app.company)}</b></td>` +
        `<td style="padding:6px 12px">${escapeHtml(app.status)}</td></tr>`
    )
    .join('');
  const html =
    `<p>Hi ${escapeHtml(user.name)},</p><p>These job applications are due for a follow-up:</p>` +
    `<table style="border-collapse:collapse;font-family:sans-serif">${rows}</table>` +
    `<p><a href="${escapeHtml(appUrl)}">Open JobTrack</a></p>` +
    `<p style="color:#667085;font-size:12px">You can turn off reminder emails in JobTrack at any time.</p>`;

  return { to: user.email, subject, text, html };
}

/**
 * Finds follow-ups due today or tomorrow that haven't been reminded yet and
 * emails each user one digest. A reminder is only marked as sent after the
 * email succeeds, so a failed send is retried on the next run.
 *
 * @param {object} [opts]
 * @param {Date}   [opts.now]     current time (injectable for tests)
 * @param {string} [opts.userId]  restrict to one user ("check now" button)
 */
async function runReminders({ now = new Date(), userId } = {}) {
  const timeZone = process.env.REMINDER_TIMEZONE || 'UTC';
  const today = calendarDay(now, timeZone);

  const conditions = Object.entries(KINDS).map(([kind, { offsetDays }]) => {
    const day = addDays(today, offsetDays);
    return { followUpDate: { $gte: day, $lt: addDays(day, 1) }, remindersSent: { $ne: kind } };
  });

  // owner: { $ne: null } skips legacy records created before accounts existed.
  const filter = { status: { $in: ACTIVE_STATUSES }, owner: userId || { $ne: null }, $or: conditions };
  const apps = await Application.find(filter).sort({ followUpDate: 1 });

  // Group by owner; work out which reminder each application needs.
  const byOwner = new Map();
  for (const app of apps) {
    const kind = calendarDay(app.followUpDate).getTime() === today.getTime() ? 'day-of' : 'day-before';
    const key = app.owner.toString();
    if (!byOwner.has(key)) byOwner.set(key, []);
    byOwner.get(key).push({ app, kind });
  }

  const summary = { emailsSent: 0, remindersSent: 0, failed: 0, skipped: 0 };
  if (byOwner.size === 0) return summary;

  const users = await User.find({ _id: { $in: [...byOwner.keys()] } });
  for (const user of users) {
    const items = byOwner.get(user.id);
    if (!user.emailReminders) {
      summary.skipped += items.length;
      continue;
    }
    try {
      await sendMail(buildEmail(user, items));
      await Promise.all(
        items.map(({ app, kind }) =>
          Application.updateOne({ _id: app._id }, { $addToSet: { remindersSent: kind } })
        )
      );
      summary.emailsSent += 1;
      summary.remindersSent += items.length;
    } catch (err) {
      summary.failed += items.length;
      console.error(`Reminder email to ${user.email} failed: ${err.message}`);
    }
  }
  return summary;
}

module.exports = { runReminders, buildEmail };
