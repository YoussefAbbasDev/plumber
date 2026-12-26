import { useState } from 'react';
import { ApiError } from '../lib/api.js';
import { signIn } from '../lib/auth.js';
import { AlertIcon, CheckIcon } from './Icons.jsx';
import { Modal } from './Modal.jsx';

export function LoginModal({ onClose, onSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function handleClose() {
    if (!submitting) onClose();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    if (!email.trim() || !password) {
      setError('اكتب الإيميل وكلمة السر.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const session = await signIn(email, password);
      onSuccess(session);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تسجيل الدخول. جرّب تاني.');
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="دخول المسؤول"
      subtitle="سجّل الدخول عشان تقدر تضيف وتعدّل وتمسح المنتجات."
      onClose={handleClose}
      size="sm"
    >
      <form className="product-form" onSubmit={handleSubmit} noValidate>
        {error ? (
          <div className="form-alert" role="alert">
            <AlertIcon size={17} />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="login-email">الإيميل</label>
          <input
            id="login-email"
            data-autofocus
            type="email"
            dir="ltr"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (error) setError('');
            }}
            placeholder="admin@example.com"
            autoComplete="username"
            disabled={submitting}
          />
        </div>

        <div className="field">
          <label htmlFor="login-password">كلمة السر</label>
          <input
            id="login-password"
            type="password"
            dir="ltr"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (error) setError('');
            }}
            autoComplete="current-password"
            disabled={submitting}
          />
          <p className="field-hint">الحساب بيتعمل من لوحة تحكم Supabase.</p>
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleClose}
            disabled={submitting}
          >
            إلغاء
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? (
              <span className="spinner" aria-hidden="true" />
            ) : (
              <CheckIcon size={18} />
            )}
            {submitting ? 'جاري الدخول…' : 'تسجيل الدخول'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
