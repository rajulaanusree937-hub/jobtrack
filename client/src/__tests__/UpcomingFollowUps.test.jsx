import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import UpcomingFollowUps from '../components/UpcomingFollowUps';
import { todayInput } from '../utils/format';

const dateOffset = (days) => {
  const date = new Date(`${todayInput()}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString();
};

const application = (id, company, status, daysUntilFollowUp) => ({
  id,
  company,
  role: 'Intern',
  status,
  followUpDate: daysUntilFollowUp == null ? null : dateOffset(daysUntilFollowUp),
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-18T12:00:00.000Z'));
});

afterEach(() => vi.useRealTimers());

describe('UpcomingFollowUps', () => {
  it('includes follow-ups from today through seven days ahead, but not outside that range', () => {
    render(
      <UpcomingFollowUps
        applications={[
          application('today', 'Today Co', 'applied', 0),
          application('last-day', 'Last Day Co', 'interviewing', 7),
          application('past', 'Past Co', 'applied', -1),
          application('later', 'Later Co', 'applied', 8),
        ]}
      />
    );

    expect(screen.getByText('Today Co')).toBeInTheDocument();
    expect(screen.getByText('Last Day Co')).toBeInTheDocument();
    expect(screen.queryByText('Past Co')).not.toBeInTheDocument();
    expect(screen.queryByText('Later Co')).not.toBeInTheDocument();
  });

  it('shows only active application statuses and sorts by follow-up date', () => {
    render(
      <UpcomingFollowUps
        applications={[
          application('later', 'Later Co', 'interviewing', 5),
          application('wishlist', 'Wishlist Co', 'wishlist', 2),
          application('earlier', 'Earlier Co', 'applied', 1),
          application('offer', 'Offer Co', 'offer', 3),
          application('no-date', 'No Date Co', 'applied', null),
        ]}
      />
    );

    const list = within(screen.getByRole('list'));
    expect(list.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringContaining('Earlier Co'),
      expect.stringContaining('Later Co'),
    ]);
    expect(screen.queryByText('Wishlist Co')).not.toBeInTheDocument();
    expect(screen.queryByText('Offer Co')).not.toBeInTheDocument();
    expect(screen.queryByText('No Date Co')).not.toBeInTheDocument();
  });

  it('shows an empty state when there are no upcoming follow-ups', () => {
    render(<UpcomingFollowUps applications={[application('past', 'Past Co', 'applied', -1)]} />);

    expect(screen.getByText('No follow-ups in the next 7 days.')).toBeInTheDocument();
  });
});
