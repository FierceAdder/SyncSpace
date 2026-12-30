import { createContext, useContext, useState, useCallback } from 'react';
import { CircleCheck, CircleAlert, Info, TriangleAlert } from 'lucide-react';
import './Toast.css';

const ToastContext = createContext(null);

const EXIT_MS = 200;
const ICONS = { success: CircleCheck, error: CircleAlert, warning: TriangleAlert, info: Info };

let toastId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.map(t => t.id === id ? { ...t, leaving: true } : t));
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), EXIT_MS);
  }, []);

  const addToast = useCallback((message, type = 'info', duration = 3500) => {
    const id = ++toastId;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => removeToast(id), duration);
    return id;
  }, [removeToast]);

  const toast = {
    success: (msg) => addToast(msg, 'success'),
    error: (msg) => addToast(msg, 'error'),
    info: (msg) => addToast(msg, 'info'),
    warning: (msg) => addToast(msg, 'warning'),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toasts" role="status">
        {toasts.map(t => {
          const Icon = ICONS[t.type] || Info;
          return (
            <button
              key={t.id}
              className={`toast toast-${t.type} ${t.leaving ? 'leaving' : ''}`}
              onClick={() => removeToast(t.id)}
              title="Dismiss"
            >
              <Icon size={16} />
              <span>{t.message}</span>
            </button>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
