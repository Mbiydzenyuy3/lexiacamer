import React, { useEffect, useId, useRef } from 'react';

/**
 * MOCK-UP of the one confirmation window every destructive action uses.
 * Cancel has the focus, so an accidental Enter changes nothing.
 */
export default function ConfirmWindow({ title, children, cancel, confirm, danger = false, onCancel, onConfirm }) {
  const id = useId();
  const cancelRef = useRef(null);
  useEffect(() => { cancelRef.current?.focus({ preventScroll: true }); }, []);
  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }} onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.5)', display: 'grid', placeItems: 'center', padding: '1.25rem' }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby={id} className="card" style={{ width: '100%', maxWidth: 320, textAlign: 'center' }}>
        <p id={id}><strong>{title}</strong></p>
        <div className="text-sm">{children}</div>
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
          <button type="button" ref={cancelRef} className="btn btn-ghost" style={{ flex: 1 }} onClick={onCancel}>{cancel}</button>
          <button type="button" className={`btn ${danger ? 'your-data-danger-solid' : 'btn-primary'}`} style={{ flex: 1 }} onClick={onConfirm}>{confirm}</button>
        </div>
      </div>
    </div>
  );
}
