import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider, useTheme } from '../context/ThemeContext';

const originalMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia');

function mockSystemTheme(matches) {
  const listeners = new Set();
  const mediaQuery = {
    matches,
    addEventListener: vi.fn((_event, listener) => listeners.add(listener)),
    removeEventListener: vi.fn((_event, listener) => listeners.delete(listener)),
  };
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn(() => mediaQuery),
  });

  return {
    setMatches(nextMatches) {
      mediaQuery.matches = nextMatches;
      listeners.forEach((listener) => listener({ matches: nextMatches }));
    },
  };
}

function ThemeControls() {
  const { theme, setTheme } = useTheme();
  return (
    <>
      <output>{theme}</output>
      <label>
        Dark mode
        <input
          type="checkbox"
          checked={theme === 'dark'}
          onChange={(event) => setTheme(event.target.checked ? 'dark' : 'light')}
        />
      </label>
    </>
  );
}

const renderTheme = () =>
  render(
    <ThemeProvider>
      <ThemeControls />
    </ThemeProvider>
  );

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
  if (originalMatchMedia) {
    Object.defineProperty(window, 'matchMedia', originalMatchMedia);
  } else {
    delete window.matchMedia;
  }
});

describe('theme selection', () => {
  it('follows the system preference until a choice is saved', () => {
    const systemTheme = mockSystemTheme(true);
    renderTheme();

    expect(screen.getByText('dark')).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');

    act(() => systemTheme.setMatches(false));
    expect(screen.getByText('light')).toBeInTheDocument();
    expect(document.documentElement).not.toHaveAttribute('data-theme');
  });

  it('uses a saved theme instead of the system preference', () => {
    mockSystemTheme(true);
    window.localStorage.setItem('jobtrack-theme', 'light');

    renderTheme();

    expect(screen.getByText('light')).toBeInTheDocument();
    expect(document.documentElement).not.toHaveAttribute('data-theme');
  });

  it('persists an explicit selection across a remount', async () => {
    mockSystemTheme(false);
    const user = userEvent.setup();
    const firstRender = renderTheme();

    await user.click(screen.getByRole('checkbox', { name: 'Dark mode' }));

    expect(window.localStorage.getItem('jobtrack-theme')).toBe('dark');
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');

    firstRender.unmount();
    renderTheme();

    expect(screen.getByText('dark')).toBeInTheDocument();
  });
});
