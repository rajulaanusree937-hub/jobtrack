import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ApplicationForm from '../components/ApplicationForm';
import { ApiError } from '../api/client';

describe('ApplicationForm', () => {
  it('shows validation errors and does not submit an empty form', async () => {
    const onSubmit = vi.fn();
    render(<ApplicationForm onSubmit={onSubmit} onCancel={() => {}} />);

    await userEvent.click(screen.getByRole('button', { name: /add application/i }));

    expect(screen.getByText('Company is required')).toBeInTheDocument();
    expect(screen.getByText('Role is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits a trimmed payload with nulls for empty optional fields', async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    render(<ApplicationForm onSubmit={onSubmit} onCancel={() => {}} />);

    await userEvent.type(screen.getByLabelText(/company/i), '  Acme  ');
    await userEvent.type(screen.getByLabelText(/^role/i), 'Intern');
    await userEvent.click(screen.getByRole('button', { name: /add application/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ company: 'Acme', role: 'Intern', status: 'wishlist', salary: null, appliedDate: null })
    );
  });

  it('auto-fills the applied date when status moves past wishlist', async () => {
    render(<ApplicationForm onSubmit={vi.fn()} onCancel={() => {}} />);
    await userEvent.selectOptions(screen.getByLabelText(/status/i), 'applied');
    expect(screen.getByLabelText(/applied on/i).value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('maps server-side field errors back onto the form', async () => {
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiError('Validation failed', 400, [{ field: 'jobUrl', message: 'jobUrl must be a valid uri' }])
    );
    render(<ApplicationForm onSubmit={onSubmit} onCancel={() => {}} />);

    await userEvent.type(screen.getByLabelText(/company/i), 'Acme');
    await userEvent.type(screen.getByLabelText(/^role/i), 'Intern');
    await userEvent.click(screen.getByRole('button', { name: /add application/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Validation failed');
    expect(screen.getByText('jobUrl must be a valid uri')).toBeInTheDocument();
  });
});
