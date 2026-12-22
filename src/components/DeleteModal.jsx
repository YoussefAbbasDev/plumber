import { useState } from 'react';
import { ApiError } from '../lib/api.js';
import { AlertIcon, TrashIcon } from './Icons.jsx';
import { Modal } from './Modal.jsx';

export function DeleteModal({ product, onClose, onConfirm }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function handleClose() {
    if (!submitting) onClose();
  }

  async function handleConfirm() {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await onConfirm(product);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'تعذر مسح المنتج. جرّب تاني.',
      );
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="مسح المنتج؟"
      subtitle="التأكيد قبل الحذف عشان منمسحش حاجة بالغلط."
      onClose={handleClose}
      size="sm"
    >
      <div className="confirm-box">
        <span className="confirm-icon" aria-hidden="true">
          <TrashIcon size={20} />
        </span>
        <div>
          <p className="confirm-text">
            هيتم مسح <strong>«{product.name}»</strong> وكوده{' '}
            <span className="confirm-code" dir="ltr">
              {product.code}
            </span>{' '}
            من الكتالوج.
          </p>
          <p className="confirm-note">لو غيرت رأيك بعد المسح، هتحتاج تضيفه من الأول.</p>
        </div>
      </div>

      {error ? (
        <div className="form-alert confirm-alert" role="alert">
          <AlertIcon size={17} />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="form-actions">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={handleClose}
          disabled={submitting}
          data-autofocus
        >
          إلغاء
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={handleConfirm}
          disabled={submitting}
        >
          {submitting ? (
            <span className="spinner" aria-hidden="true" />
          ) : (
            <TrashIcon size={17} />
          )}
          {submitting ? 'جاري المسح…' : 'مسح المنتج'}
        </button>
      </div>
    </Modal>
  );
}
