import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';

const json = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

function renderWithEmailStatus(status) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url) => {
      if (url === '/api/auth/me') return json(200, { data: { id: 'u1', name: 'Demo User', email: 'd@x.io', emailReminders: true } });
      if (url === '/api/notifications/status') return json(200, { data: { emailReminders: true, ...status } });
      if (url.startsWith('/api/applications/stats'))
        return json(200, { data: { total: 0, byStatus: { wishlist: 0, applied: 0, interviewing: 0, offer: 0, rejected: 0 }, responseRate: 0, upcomingFollowUps: 0 } });
      if (url.startsWith('/api/applications/upcoming')) return json(200, { data: [] });
      return json(200, { data: [], pagination: { page: 1, pages: 1, total: 0 } });
    })
  );
  render(<ThemeProvider><AuthProvider><App /></AuthProvider></ThemeProvider>);
}

describe('UserMenu email section', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('in the deployed app, says reminders are automatic and hides the manual email buttons', async () => {
    renderWithEmailStatus({ emailConfigured: false, scheduled: true });
    await userEvent.click(await screen.findByRole('button', { name: /demo user/i }));

    expect(await screen.findByText(/sent automatically at about 9 AM/i)).toBeInTheDocument();
    expect(screen.queryByText(/printed in the API terminal/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /send me a test email/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /check for due follow-ups/i })).not.toBeInTheDocument();
  });

  it('locally without email set up, shows the console note and the manual buttons', async () => {
    renderWithEmailStatus({ emailConfigured: false, scheduled: false });
    await userEvent.click(await screen.findByRole('button', { name: /demo user/i }));

    expect(await screen.findByText(/printed in the API terminal/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send me a test email/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /check for due follow-ups/i })).toBeInTheDocument();
  });
});
