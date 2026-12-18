import { todayInput } from './format';

/**
 * Client-side mirror of the API's validation rules, for instant feedback.
 * The server remains the source of truth and re-validates everything.
 * Returns an object of { field: message }; empty when valid.
 */
export function validateApplication(values) {
  const errors = {};
  const company = values.company.trim();
  const role = values.role.trim();

  if (!company) errors.company = 'Company is required';
  else if (company.length > 100) errors.company = 'Company must be at most 100 characters';

  if (!role) errors.role = 'Role is required';
  else if (role.length > 100) errors.role = 'Role must be at most 100 characters';

  if (values.jobUrl && !/^https?:\/\/\S+\.\S+/.test(values.jobUrl.trim())) {
    errors.jobUrl = 'Enter a valid URL starting with http:// or https://';
  }

  if (values.salary !== '' && (Number.isNaN(Number(values.salary)) || Number(values.salary) < 0)) {
    errors.salary = 'Salary must be a positive number';
  }

  if (values.status !== 'wishlist' && !values.appliedDate) {
    errors.appliedDate = 'Applied date is required once you have applied';
  } else if (values.appliedDate && values.appliedDate > todayInput()) {
    errors.appliedDate = 'Applied date cannot be in the future';
  }

  if (values.appliedDate && values.followUpDate && values.followUpDate < values.appliedDate) {
    errors.followUpDate = 'Follow-up must be on or after the applied date';
  }

  if (values.notes.length > 2000) errors.notes = 'Notes must be at most 2000 characters';

  return errors;
}
