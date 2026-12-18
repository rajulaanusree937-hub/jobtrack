import { describe, it, expect } from 'vitest';
import { validateApplication } from '../utils/validation';

const base = {
  company: 'Acme', role: 'Intern', status: 'wishlist', location: '', jobUrl: '',
  salary: '', appliedDate: '', followUpDate: '', notes: '',
};

describe('validateApplication', () => {
  it('accepts a minimal valid wishlist entry', () => {
    expect(validateApplication(base)).toEqual({});
  });

  it('requires company and role (whitespace is not enough)', () => {
    const errors = validateApplication({ ...base, company: '  ', role: '' });
    expect(errors).toHaveProperty('company');
    expect(errors).toHaveProperty('role');
  });

  it('requires an applied date once status is past wishlist', () => {
    expect(validateApplication({ ...base, status: 'applied' })).toHaveProperty('appliedDate');
    expect(validateApplication({ ...base, status: 'applied', appliedDate: '2026-01-01' })).toEqual({});
  });

  it('rejects a follow-up before the applied date', () => {
    const errors = validateApplication({ ...base, appliedDate: '2026-02-10', followUpDate: '2026-02-01' });
    expect(errors).toHaveProperty('followUpDate');
  });

  it('validates URL and salary', () => {
    const errors = validateApplication({ ...base, jobUrl: 'example', salary: '-1' });
    expect(errors).toHaveProperty('jobUrl');
    expect(errors).toHaveProperty('salary');
  });
});
