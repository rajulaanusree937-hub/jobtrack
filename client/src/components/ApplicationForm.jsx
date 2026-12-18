import { useState } from 'react';
import { STATUSES } from '../utils/constants';
import { toDateInput, todayInput } from '../utils/format';
import { validateApplication } from '../utils/validation';

const EMPTY = {
  company: '',
  role: '',
  status: 'wishlist',
  location: '',
  jobUrl: '',
  salary: '',
  appliedDate: '',
  followUpDate: '',
  notes: '',
};

const fromApplication = (a) => ({
  ...EMPTY,
  ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, a[k] ?? ''])),
  appliedDate: toDateInput(a.appliedDate),
  followUpDate: toDateInput(a.followUpDate),
});

/** Converts form state to an API payload (empty strings -> null for dates/numbers). */
const toPayload = (v) => ({
  ...v,
  company: v.company.trim(),
  role: v.role.trim(),
  salary: v.salary === '' ? null : Number(v.salary),
  appliedDate: v.appliedDate || null,
  followUpDate: v.followUpDate || null,
});

export default function ApplicationForm({ initial, onSubmit, onCancel }) {
  const [values, setValues] = useState(initial ? fromApplication(initial) : EMPTY);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    const next = { ...values, [name]: value };
    // Convenience: default the applied date to today when moving past "wishlist".
    if (name === 'status' && value !== 'wishlist' && !values.appliedDate) next.appliedDate = todayInput();
    setValues(next);
    if (touched[name] || errors[name]) setErrors(validateApplication(next));
  };

  const handleBlur = (e) => {
    setTouched((t) => ({ ...t, [e.target.name]: true }));
    setErrors(validateApplication(values));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = validateApplication(values);
    setErrors(clientErrors);
    setTouched(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, true])));
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    setFormError('');
    try {
      await onSubmit(toPayload(values));
    } catch (err) {
      // Map server-side field errors back onto the form.
      const serverErrors = Object.fromEntries((err.details || []).map((d) => [d.field, d.message]));
      setErrors(serverErrors);
      setFormError(err.message || 'Something went wrong');
      setSubmitting(false);
    }
  };

  const field = (name) => ({
    id: name,
    name,
    value: values[name],
    onChange: handleChange,
    onBlur: handleBlur,
    'aria-invalid': !!(touched[name] && errors[name]),
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
  });

  const errorFor = (name) =>
    touched[name] && errors[name] ? (
      <span className="field-error" id={`${name}-error`}>{errors[name]}</span>
    ) : null;

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      {formError && <div className="form-error" role="alert">{formError}</div>}

      <div className="form-row">
        <label htmlFor="company">
          Company *
          <input {...field('company')} maxLength={100} autoFocus />
          {errorFor('company')}
        </label>
        <label htmlFor="role">
          Role *
          <input {...field('role')} maxLength={100} />
          {errorFor('role')}
        </label>
      </div>

      <div className="form-row">
        <label htmlFor="status">
          Status
          <select {...field('status')}>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>
        <label htmlFor="location">
          Location
          <input {...field('location')} maxLength={100} placeholder="e.g. Remote" />
        </label>
      </div>

      <div className="form-row">
        <label htmlFor="appliedDate">
          Applied on {values.status !== 'wishlist' && '*'}
          <input type="date" {...field('appliedDate')} max={todayInput()} />
          {errorFor('appliedDate')}
        </label>
        <label htmlFor="followUpDate">
          Follow up on
          <input type="date" {...field('followUpDate')} min={values.appliedDate || undefined} />
          {errorFor('followUpDate')}
        </label>
      </div>

      <div className="form-row">
        <label htmlFor="jobUrl">
          Job posting URL
          <input type="url" {...field('jobUrl')} placeholder="https://…" />
          {errorFor('jobUrl')}
        </label>
        <label htmlFor="salary">
          Stipend / salary
          <input type="number" min="0" step="any" {...field('salary')} />
          {errorFor('salary')}
        </label>
      </div>

      <label htmlFor="notes">
        Notes
        <textarea {...field('notes')} rows={3} maxLength={2000} />
        {errorFor('notes')}
      </label>

      <div className="form-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving…' : initial ? 'Save changes' : 'Add application'}
        </button>
      </div>
    </form>
  );
}
