import { AlertIcon, CheckIcon } from './Icons.jsx';

export function Toast({ toast }) {
  if (!toast) return null;
  const isError = toast.type === 'error';

  return (
    <div
      key={toast.id}
      className={`toast ${isError ? 'toast-error' : 'toast-success'}`}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
    >
      <span className="toast-icon" aria-hidden="true">
        {isError ? <AlertIcon size={17} /> : <CheckIcon size={17} />}
      </span>
      <span>{toast.message}</span>
    </div>
  );
}
