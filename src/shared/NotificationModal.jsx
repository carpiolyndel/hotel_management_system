import React from 'react';
import './NotificationModal.css';

function NotificationModal({ type = 'success', message, onClose }) {
  if (!message) return null;
  const isError = type === 'error';

  return (
    <div className="notification-modal-backdrop" role="presentation">
      <section className={`notification-modal ${isError ? 'error' : 'success'}`} role={isError ? 'alertdialog' : 'dialog'} aria-modal="true" aria-labelledby="notification-modal-title" aria-describedby="notification-modal-message">
        <div className="notification-modal-icon" aria-hidden="true">{isError ? '!' : '✓'}</div>
        <h2 id="notification-modal-title">{isError ? 'Error' : 'Success'}</h2>
        <p id="notification-modal-message">{message}</p>
        <button type="button" onClick={onClose} autoFocus>OK</button>
      </section>
    </div>
  );
}

export default NotificationModal;
