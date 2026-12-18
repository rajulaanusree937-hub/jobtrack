const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const authRoutes = require('./routes/authRoutes');
const applicationRoutes = require('./routes/applicationRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// The app is built separately from server.js so tests can import it
// without opening a port or connecting to a real database.
// In production the API also serves the built React app (client/dist), so the
// site and API share one origin: no CORS, and the session cookie is first-party.
const CLIENT_DIST = path.join(__dirname, '..', '..', 'client', 'dist');

function createApp() {
  const app = express();
  const serveClient = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(CLIENT_DIST, 'index.html'));

  // Behind a hosting proxy (e.g. Render): trust X-Forwarded-For so rate
  // limiting sees the real client IP and secure cookies work over HTTPS.
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

  app.use(helmet());
  // credentials: true lets the browser send the session cookie cross-origin.
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

  // Friendly answer for people who open the API address in a browser
  // (only when the React app isn't being served from here).
  if (!serveClient) app.get('/', (_req, res) => {
    res.json({
      name: 'JobTrack API',
      message: `This is the API. Open the web app at ${process.env.APP_URL || 'http://localhost:5173'}`,
      health: '/api/health',
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/applications', applicationRoutes);
  app.use('/api/notifications', notificationRoutes);

  if (serveClient) {
    app.use(express.static(CLIENT_DIST, { index: false, maxAge: '1h' }));
    // Any non-API GET returns the React app (it has no client-side routes, but
    // this keeps refreshes and deep links working).
    app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
