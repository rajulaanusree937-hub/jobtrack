const nodemailer = require('nodemailer');

let transport;
let consoleMode = false;

/**
 * Uses real SMTP (e.g. Gmail) when SMTP_HOST is configured. Otherwise emails
 * are printed to the console, so the app works without any email account.
 */
function getTransport() {
  if (transport) return transport;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE } = process.env;

  if (SMTP_HOST) {
    transport = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT) || 465,
      secure: SMTP_SECURE ? SMTP_SECURE === 'true' : Number(SMTP_PORT || 465) === 465,
      auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
    });
  } else {
    consoleMode = true;
    transport = nodemailer.createTransport({ jsonTransport: true });
  }
  return transport;
}

async function sendMail({ to, subject, text, html }) {
  const t = getTransport();
  const from = process.env.MAIL_FROM || process.env.SMTP_USER || 'JobTrack <no-reply@jobtrack.local>';
  const info = await t.sendMail({ from, to, subject, text, html });

  if (consoleMode && process.env.NODE_ENV !== 'test') {
    console.log(`\n[email not sent: SMTP not configured]\nTo: ${to}\nSubject: ${subject}\n${text}\n`);
  }
  return info;
}

const isEmailConfigured = () => Boolean(process.env.SMTP_HOST);

/** For tests: swap in a fake transport. */
function setTransport(t) {
  transport = t;
  consoleMode = false;
}

module.exports = { sendMail, isEmailConfigured, setTransport };
