import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateAuth(mode, { name, email, password }) {
  const errors = {};
  if (mode === 'register' && !name.trim()) errors.name = 'Name is required';
  if (!EMAIL_RE.test(email.trim())) errors.email = 'Enter a valid email address';
  if (!password) errors.password = 'Password is required';
  else if (mode === 'register') {
    if (password.length < 8) errors.password = 'Password must be at least 8 characters';
    else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      errors.password = 'Password must contain a letter and a number';
    }
  }
  return errors;
}

export default function AuthPage() {
  const { login, register, sessionExpired } = useAuth();
  const [mode, setMode] = useState('login');
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === 'register';

  const switchMode = () => {
    setMode(isRegister ? 'login' : 'register');
    setErrors({});
    setFormError('');
  };

  const handleChange = (e) => {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
    if (errors[e.target.name]) setErrors((er) => ({ ...er, [e.target.name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = validateAuth(mode, values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    setFormError('');
    try {
      const email = values.email.trim();
      if (isRegister) await register({ name: values.name.trim(), email, password: values.password });
      else await login({ email, password: values.password });
    } catch (err) {
      setErrors(Object.fromEntries((err.details || []).map((d) => [d.field, d.message])));
      setFormError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>JobTrack</h1>
        <p className="muted">Keep every internship application, deadline and follow-up in one place.</p>

        <h2>{isRegister ? 'Create your account' : 'Log in'}</h2>

        {sessionExpired && !formError && (
          <div className="form-info" role="status">Your session ended. Please log in again.</div>
        )}
        {formError && <div className="form-error" role="alert">{formError}</div>}

        <form className="form" onSubmit={handleSubmit} noValidate>
          {isRegister && (
            <label htmlFor="name">
              Name
              <input id="name" name="name" value={values.name} onChange={handleChange} autoComplete="name" aria-invalid={!!errors.name} />
              {errors.name && <span className="field-error">{errors.name}</span>}
            </label>
          )}
          <label htmlFor="email">
            Email
            <input id="email" name="email" type="email" value={values.email} onChange={handleChange} autoComplete="email" aria-invalid={!!errors.email} />
            {errors.email && <span className="field-error">{errors.email}</span>}
          </label>
          <label htmlFor="password">
            Password
            <input
              id="password"
              name="password"
              type="password"
              value={values.password}
              onChange={handleChange}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              aria-invalid={!!errors.password}
            />
            {errors.password && <span className="field-error">{errors.password}</span>}
            {isRegister && !errors.password && (
              <span className="hint">At least 8 characters, with a letter and a number.</span>
            )}
          </label>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button type="button" className="link-btn" onClick={switchMode}>
            {isRegister ? 'Log in' : 'Create one'}
          </button>
        </p>
      </div>
    </div>
  );
}
