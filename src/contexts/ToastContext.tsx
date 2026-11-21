import { createContext, useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import "./Toast.css";

type ToastType = "success" | "error";

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

const AUTO_DISMISS_MS = 4000;

// Lets non-React modules (e.g. the axios interceptor in api.ts, which runs
// outside the component tree) trigger a toast without needing a hook.
let globalShowToast: ((message: string, type?: ToastType) => void) | null = null;

export function showGlobalToast(message: string, type: ToastType = "error") {
  globalShowToast?.(message, type);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = "success") => {
      const dialogs = document.querySelectorAll<HTMLDialogElement>("dialog:modal");
      // Modal backgrounds are inert; their live regions cannot announce new errors.
      setHost(dialogs[dialogs.length - 1]?.querySelector<HTMLElement>(".dialog-feedback") ?? null);
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => dismissToast(id), AUTO_DISMISS_MS);
    },
    [dismissToast],
  );

  useEffect(() => {
    globalShowToast = showToast;
    return () => {
      globalShowToast = null;
    };
  }, [showToast]);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {createPortal(<div className="toast-container" aria-live="polite" aria-atomic="true">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.type}`} role="status">
            <button
              type="button"
              className="toast-close"
              aria-label="Đóng thông báo"
              onClick={() => dismissToast(t.id)}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M4 4L20 20M20 4L4 20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </button>
            <span className="toast-icon-badge" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="12" fill="currentColor" />
                {t.type === "success" ? (
                  <path
                    d="M6.5 12.5L10 16L17.5 8"
                    stroke="var(--color-surface)"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : (
                  <>
                    <rect x="11" y="6" width="2" height="7.5" rx="1" fill="var(--color-surface)" />
                    <circle cx="12" cy="16.8" r="1.3" fill="var(--color-surface)" />
                  </>
                )}
              </svg>
            </span>
            <span className="toast-message">{t.message}</span>
          </div>
        ))}
      </div>, host?.isConnected ? host : document.body)}
    </ToastContext.Provider>
  );
}
