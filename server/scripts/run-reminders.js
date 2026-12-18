// Runs the follow-up reminder check once and exits: `npm run reminders`.
// Used by the scheduled GitHub Actions workflow, so reminders are sent even
// when the web server is asleep or the laptop is off.
require('dotenv').config();
const { connectDB, disconnectDB } = require('../src/config/db');
const { runReminders } = require('../src/services/reminderService');
const { isEmailConfigured } = require('../src/services/mailer');

(async () => {
  if (!isEmailConfigured()) console.warn('Warning: SMTP is not configured, emails will only be printed.');
  await connectDB(process.env.MONGODB_URI);
  const s = await runReminders();
  console.log(`Reminders: ${s.emailsSent} email(s) sent, ${s.remindersSent} follow-up(s), ${s.failed} failed, ${s.skipped} skipped (reminders off)`);
  await disconnectDB();
  process.exit(s.failed ? 1 : 0); // a failed send shows up as a failed workflow run
})().catch((err) => {
  console.error('Reminder run failed:', err.message);
  process.exit(1);
});
