import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import useExit from '../hooks/useExit';
import './Modal.css';

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select, [contenteditable="true"]';

export default function Modal({ isOpen, onClose, title, children, size = 'md' }) {
  const overlayRef = useRef(null);
  const contentRef = useRef(null);
  useExit(overlayRef, isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement;
    document.body.style.overflow = 'hidden';
    // Leave focus alone when a field inside already took it with autoFocus
    if (!contentRef.current.contains(opener)) contentRef.current.focus();
    return () => {
      document.body.style.overflow = '';
      if (opener?.isConnected) opener.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') return onClose();
      if (e.key !== 'Tab') return;
      // Keep Tab inside the dialog
      const items = [...contentRef.current.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent);
      const edge = e.shiftKey ? items[0] : items.at(-1);
      const active = document.activeElement;
      if (active === edge || !contentRef.current.contains(active) || (e.shiftKey && active === contentRef.current)) {
        e.preventDefault();
        (e.shiftKey ? items.at(-1) : items[0])?.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" ref={overlayRef} onClick={(e) => { if (e.target === overlayRef.current) onClose(); }}>
      <div className={`modal-content modal-${size}`} ref={contentRef} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <div className="modal-header">
          <h3 className="modal-title">{title}</h3>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          {children}
        </div>
      </div>
    </div>
  );
}
