import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';

const json = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

const frigga = { id: 'a1', company: 'Frigga Cloud', role: 'SDE Intern', status: 'interviewing', followUpDate: null };
const acme = { id: 'a2', company: 'Acme Corp', role: 'Frontend Intern', status: 'applied', followUpDate: null };

describe('Dashboard: upcoming follow-ups panel', () => {
  beforeEach(() => {
    const inDays = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10) + 'T00:00:00.000Z';
    frigga.followUpDate = inDays(1);
    acme.followUpDate = inDays(4);

    vi.stubGlobal(
      'fetch',
      vi.fn((url) => {
        if (url === '/api/auth/me') return json(200, { data: { id: 'u1', name: 'Demo User', email: 'd@x.io', emailReminders: true } });
        if (url.startsWith('/api/applications/stats'))
          return json(200, { data: { total: 2, byStatus: { wishlist: 0, applied: 1, interviewing: 1, offer: 0, rejected: 0 }, responseRate: 50, upcomingFollowUps: 2 } });
        if (url.startsWith('/api/applications/upcoming')) return json(200, { data: [frigga, acme] });
        if (url.startsWith('/api/applications')) {
          // The main list honours the search, like the real API.
          const search = new URL(url, 'http://x').searchParams.get('search') || '';
          const data = [frigga, acme].filter((a) => a.company.toLowerCase().includes(search.toLowerCase()));
          return json(200, { data, pagination: { page: 1, pages: 1, total: data.length } });
        }
        return json(404, {});
      })
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('keeps showing every upcoming follow-up while the list is searched', async () => {
    render(
      <ThemeProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ThemeProvider>
    );

    const panel = await screen.findByRole('region', { name: 'Upcoming follow-ups' });
    expect(await within(panel).findByText('Frigga Cloud')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Search applications'), 'Acme');
    // wait for the debounced search to narrow the main list
    await screen.findByText('Frontend Intern');
    await vi.waitFor(() => expect(screen.queryByText('SDE Intern', { selector: 'h3' })).not.toBeInTheDocument());

    // ...but the panel still lists both follow-ups
    expect(within(panel).getByText('Frigga Cloud')).toBeInTheDocument();
    expect(within(panel).getByText('Acme Corp')).toBeInTheDocument();
  });
});
