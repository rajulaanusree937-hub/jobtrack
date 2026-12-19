const { sendMail, isEmailConfigured } = require('../services/mailer');
const { runReminders } = require('../services/reminderService');
const ApiError = require('../utils/ApiError');

// In the deployed app reminders are sent by a scheduled job (GitHub
// Actions), not by this server, which may have no email account and whose
// host can block outgoing mail. The manual email actions are turned off there:
// a "check now" without real email would mark reminders as sent that nobody
// received, and the scheduled job would then skip them.
const isScheduledMode = () => process.env.DISABLE_REMINDER_JOB === 'true';
const SCHEDULED_MESSAGE = 'Reminder emails are sent automatically on a schedule, so this action is not available here';

// GET /api/notifications/status
exports.status = (req, res) => {
  res.json({
    data: {
      emailConfigured: isEmailConfigured(),
      scheduled: isScheduledMode(),
      emailReminders: req.user.emailReminders,
    },
  });
};

// POST /api/notifications/test : sends a test email to the logged-in user
exports.sendTest = async (req, res) => {
  if (isScheduledMode()) throw new ApiError(409, SCHEDULED_MESSAGE);
  await sendMail({
    to: req.user.email,
    subject: 'JobTrack test email',
    text: `Hi ${req.user.name},\n\nEmail reminders are working. You'll get an email the day before and on the day of each follow-up.\n\nJobTrack`,
  });
  res.json({
    data: {
      sentTo: req.user.email,
      delivered: isEmailConfigured(),
      message: isEmailConfigured()
        ? `Test email sent to ${req.user.email}`
        : 'Email is not configured on the server; the email was printed in the API console instead',
    },
  });
};

// POST /api/notifications/check : runs the reminder check now, for this user only
exports.checkNow = async (req, res) => {
  if (isScheduledMode()) throw new ApiError(409, SCHEDULED_MESSAGE);
  const summary = await runReminders({ userId: req.user._id });
  res.json({ data: summary });
};
