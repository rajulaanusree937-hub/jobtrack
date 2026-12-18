import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { validateAuth } from '../components/AuthPage';

const json = (status, body) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

const renderApp = () =>
  render(
    <ThemeProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </ThemeProvider>
  );

describe('validateAuth', () => {
  it('validates email and password strength on register', () => {
    expect(validateAuth('register', { name: '', email: 'bad', password: 'short' })).toEqual({
      name: 'Name is required',
      email: 'Enter a valid email address',
      password: 'Password must be at least 8 characters',
    });
    expect(validateAuth('register', { name: 'A', email: 'a@b.co', password: 'abcdefgh' }).password).toMatch(/number/);
    expect(validateAuth('register', { name: 'A', email: 'a@b.co', password: 'abcd1234' })).toEqual({});
  });

  it('does not apply strength rules on login', () => {
    expect(validateAuth('login', { name: '', email: 'a@b.co', password: 'x' })).toEqual({});
  });
});

describe('login flow', () => {
  let fetchMock;
  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows the login page when there is no session', async () => {
    fetchMock.mockReturnValueOnce(json(401, { error: { message: 'Please log in' } }));
    renderApp();
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  it('shows the server error for wrong credentials', async () => {
    fetchMock
      .mockReturnValueOnce(json(401, { error: { message: 'Please log in' } }))
      .mockReturnValueOnce(json(401, { error: { message: 'Incorrect email or password' } }));
    renderApp();

    await userEvent.type(await screen.findByLabelText('Email'), 'a@b.co');
    await userEvent.type(screen.getByLabelText(/^Password/), 'wrongpass1');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password');
    const [url, opts] = fetchMock.mock.calls[1];
    expect(url).toBe('/api/auth/login');
    expect(opts.credentials).toBe('include');
  });

  it('switches to registration and blocks a weak password', async () => {
    fetchMock.mockReturnValueOnce(json(401, {}));
    renderApp();
    await userEvent.click(await screen.findByRole('button', { name: 'Create one' }));
    await userEvent.type(screen.getByLabelText('Name'), 'Ann');
    await userEvent.type(screen.getByLabelText('Email'), 'ann@x.io');
    await userEvent.type(screen.getByLabelText(/^Password/), 'short');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1); // only the initial session check
  });

  it('opens the dashboard after a successful login', async () => {
    const user = { id: 'u1', name: 'Ann Lee', email: 'ann@x.io', emailReminders: true };
    fetchMock.mockImplementation((url) => {
      if (url === '/api/auth/me') return json(401, {});
      if (url === '/api/auth/login') return json(200, { data: user });
      if (url.startsWith('/api/applications/stats'))
        return json(200, { data: { total: 0, byStatus: { wishlist: 0, applied: 0, interviewing: 0, offer: 0, rejected: 0 }, responseRate: 0, upcomingFollowUps: 0 } });
      if (url.startsWith('/api/applications')) return json(200, { data: [], pagination: { page: 1, pages: 1, total: 0 } });
      return json(404, {});
    });
    renderApp();

    await userEvent.type(await screen.findByLabelText('Email'), 'ann@x.io');
    await userEvent.type(screen.getByLabelText(/^Password/), 'secret123');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Ann Lee')).toBeInTheDocument();
    expect(await screen.findByText(/No applications yet/)).toBeInTheDocument();
  });
});
