const express = require('express');
const { rateLimit } = require('express-rate-limit');
const controller = require('../controllers/notificationController');
const requireAuth = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

// Sending email costs money/quotas: cap manual triggers per user.
const emailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => req.user.id,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: { message: 'Too many emails requested. Try again later' } },
});

router.get('/status', controller.status);
router.post('/test', emailLimiter, controller.sendTest);
router.post('/check', emailLimiter, controller.checkNow);

module.exports = router;
