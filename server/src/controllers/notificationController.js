const { sendMail, isEmailConfigured } = require('../services/mailer');
const { runReminders } = require('../services/reminderService');

// GET /api/notifications/status
exports.status = (req, res) => {
  res.json({ data: { emailConfigured: isEmailConfigured(), emailReminders: req.user.emailReminders } });
};

// POST /api/notifications/test : sends a test email to the logged-in user
exports.sendTest = async (req, res) => {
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
  const summary = await runReminders({ userId: req.user._id });
  res.json({ data: summary });
};
