import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { confirmCopy } from './confirmCopy';

/** After this long without an answer, say so. Every action here is safe to try again. */
const PATIENCE_MS = 20_000;

/**
 * The one window every destructive action goes through.
 *
 * onConfirm does the work and closes the window by unmounting it. If it throws,
 * the window stays, says it did not work, and can be tried again: a parent who
 * pressed "delete" must never be told it worked when it did not. An error with
 * the message 'offline' shows offlineText.
 *
 * onConfirm is given stillWaiting(): false once the window has given up on an
 * answer. Work that finishes after that must not surprise a parent who was
 * told it failed and pressed Cancel.
 *
 * Cancel has the focus, so a stray Enter changes nothing. Once yes is pressed
 * it cannot be pressed twice, or cancelled: the request may already be there.
 */
export default function ConfirmWindow({ lang, title, children, confirm, cancel, danger = false, offlineText, onCancel, onConfirm }) {
  const c = confirmCopy(lang);
  const titleId = useId();
  const textId = useId();
  const panelRef = useRef(null);
  const cancelRef = useRef(null);
  const busyRef = useRef(false);
  const onCancelRef = useRef(onCancel);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { onCancelRef.current = onCancel; });

  useEffect(() => {
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    cancelRef.current?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === 'Escape' && !busyRef.current) { onCancelRef.current(); return; }
      if (e.key !== 'Tab') return;
      // Keep Tab inside: the page behind is out of reach while this is open.
      const items = [...panelRef.current.querySelectorAll('button:not(:disabled), input:not(:disabled)')];
      if (!items.length) { e.preventDefault(); return; }
      const edge = e.shiftKey ? items[0] : items.at(-1);
      if (document.activeElement === edge || !panelRef.current.contains(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? items.at(-1) : items[0]).focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  const yes = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    let timer;
    let waiting = true;
    try {
      const late = new Promise((_, no) => { timer = setTimeout(() => { waiting = false; no(new Error('no answer')); }, PATIENCE_MS); });
      await Promise.race([onConfirm(() => waiting), late]);
    } catch (err) {
      setError(err?.message === 'offline' && offlineText ? offlineText : c.failed);
    } finally {
      clearTimeout(timer);
      busyRef.current = false;
      setBusy(false);
    }
  };

  return createPortal(
    <div className="overlay" onClick={(e) => { if (e.target === e.currentTarget && !busyRef.current) onCancel(); }}>
      <div ref={panelRef} className="modal confirm-window" role="alertdialog" aria-modal="true"
           aria-labelledby={titleId} aria-describedby={textId}>
        <h2 id={titleId} className="confirm-title">{title}</h2>
        <div id={textId} className="confirm-text">{children}</div>
        {error && <p role="alert" className="auth-error">{error}</p>}
        <div className="confirm-actions">
          <button type="button" ref={cancelRef} className="btn btn-ghost" onClick={onCancel} disabled={busy}>{cancel || c.cancel}</button>
          <button type="button" className={`btn ${danger ? 'your-data-danger-solid' : 'btn-primary'}`} onClick={yes} disabled={busy}>
            {busy ? c.working : confirm}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
