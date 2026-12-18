const cron = require('node-cron');
const { runReminders } = require('../services/reminderService');

let running = false;

async function tick() {
  if (running) return; // never overlap two runs
  running = true;
  try {
    const s = await runReminders();
    if (s.emailsSent || s.failed) {
      console.log(`Reminders: ${s.emailsSent} email(s) sent, ${s.remindersSent} follow-up(s), ${s.failed} failed`);
    }
  } catch (err) {
    console.error('Reminder job failed:', err.message);
  } finally {
    running = false;
  }
}

/** Checks for due follow-ups every hour (configurable), plus once shortly after startup. */
function startReminderJob() {
  const schedule = process.env.REMINDER_CRON || '0 * * * *';
  if (!cron.validate(schedule)) throw new Error(`Invalid REMINDER_CRON: ${schedule}`);

  const task = cron.schedule(schedule, tick, { timezone: process.env.REMINDER_TIMEZONE || 'UTC' });
  const startup = setTimeout(tick, 5000);
  console.log(`Reminder job scheduled (${schedule}, ${process.env.REMINDER_TIMEZONE || 'UTC'})`);

  return () => {
    clearTimeout(startup);
    task.stop();
  };
}

module.exports = { startReminderJob };
