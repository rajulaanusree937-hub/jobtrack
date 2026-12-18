import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Filters, { DEFAULT_FILTERS } from '../components/Filters';
import { DEFAULT_SORT } from '../utils/constants';

describe('Filters', () => {
  it('is hidden when filters use their default values', () => {
    render(<Filters {...DEFAULT_FILTERS} onChange={vi.fn()} />);

    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
  });

  it.each([
    ['only a search', { search: 'Acme' }],
    ['only a status', { status: 'applied' }],
    ['only a non-default sort', { sort: 'company' }],
  ])('is shown when %s is active', (_label, active) => {
    render(<Filters {...DEFAULT_FILTERS} {...active} onChange={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument();
  });

  it('clears search, status and sort to defaults', async () => {
    const onChange = vi.fn();
    render(<Filters search="Acme" status="applied" sort="company" onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

    expect(onChange).toHaveBeenCalledWith({ search: '', status: '', sort: DEFAULT_SORT });
  });
});
