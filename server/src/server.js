require('dotenv').config();
const createApp = require('./app');
const { connectDB, disconnectDB } = require('./config/db');
const { startReminderJob } = require('./jobs/reminderJob');

const PORT = process.env.PORT || 5000;

async function start() {
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is not set. Copy server/.env.example to server/.env and set it.');
    process.exit(1);
  }

  try {
    await connectDB(process.env.MONGODB_URI);
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }

  const server = createApp().listen(PORT, () => {
    console.log(`API listening on http://localhost:${PORT}`);
  });

  // On hosts that sleep when idle (e.g. Render's free plan) an in-process timer
  // is unreliable; set DISABLE_REMINDER_JOB=true and run `npm run reminders`
  // on a schedule instead (see .github/workflows/reminders.yml).
  const stopReminders = process.env.DISABLE_REMINDER_JOB === 'true' ? () => {} : startReminderJob();

  server.on('error', async (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Is the API already running in another window?`);
    } else {
      console.error('Server error:', err.message);
    }
    await disconnectDB();
    process.exit(1);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down...`);
    stopReminders();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
