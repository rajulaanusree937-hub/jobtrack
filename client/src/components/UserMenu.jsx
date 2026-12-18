import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { notificationsApi } from '../api/client';

/** Account menu: email-reminder settings, test email and logout. */
export default function UserMenu({ notify }) {
  const { user, logout, updateUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [emailStatus, setEmailStatus] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    notificationsApi.status().then((r) => setEmailStatus(r.data)).catch(() => {});
    const onClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleReminders = () =>
    run(async () => {
      await updateUser({ emailReminders: !user.emailReminders });
      notify(`Email reminders turned ${user.emailReminders ? 'off' : 'on'}`);
    });

  const sendTest = () =>
    run(async () => {
      const res = await notificationsApi.sendTest();
      notify(res.data.message, res.data.delivered ? 'success' : 'info');
    });

  const checkNow = () =>
    run(async () => {
      const { data } = await notificationsApi.checkNow();
      notify(
        data.remindersSent
          ? `Sent a reminder email for ${data.remindersSent} follow-up(s)`
          : 'No follow-ups due today or tomorrow that still need a reminder',
        'info'
      );
    });

  const initials = user.name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="user-menu" ref={ref}>
      <button type="button" className="avatar-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="true">
        <span className="avatar">{initials}</span>
        <span className="user-name">{user.name}</span>
      </button>

      {open && (
        <div className="menu" role="menu">
          <div className="menu-header">
            <strong>{user.name}</strong>
            <span className="muted">{user.email}</span>
          </div>

          <label className="menu-toggle">
            <input
              type="checkbox"
              checked={theme === 'dark'}
              onChange={(e) => setTheme(e.target.checked ? 'dark' : 'light')}
            />
            <span>Dark mode</span>
          </label>

          <label className="menu-toggle">
            <input type="checkbox" checked={user.emailReminders} onChange={toggleReminders} disabled={busy} />
            <span>
              Email reminders
              <small className="muted">The day before and on the day of each follow-up</small>
            </span>
          </label>
          {emailStatus?.scheduled ? (
            <p className="menu-note info">Reminder emails are sent automatically every morning (around 9:00 AM IST).</p>
          ) : (
            emailStatus?.emailConfigured === false && (
              <p className="menu-note">Email isn't set up on the server yet, so emails are printed in the API terminal.</p>
            )
          )}

          {emailStatus && !emailStatus.scheduled && (
            <>
              <button type="button" className="menu-item" onClick={sendTest} disabled={busy}>Send me a test email</button>
              <button type="button" className="menu-item" onClick={checkNow} disabled={busy}>Check for due follow-ups now</button>
            </>
          )}
          <button type="button" className="menu-item danger" onClick={logout}>Log out</button>
        </div>
      )}
    </div>
  );
}
