import { useLayoutEffect, useId, useRef, type ReactNode } from "react";
import "./DocumentPreviewModal.css";

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  dismissible?: boolean;
  className?: string;
}

export function Modal({ title, onClose, children, dismissible = true, className = "" }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} className={`doc-preview-panel doc-preview-panel--wide ${className}`}
      aria-labelledby={titleId} onCancel={(event) => {
        // React propagates cancel through nested dialogs; only dismiss the top one.
        event.stopPropagation();
        event.preventDefault();
        if (dismissible) onClose();
      }}>
      <div className="doc-preview-header">
        <h2 id={titleId} className="doc-preview-title">{title}</h2>
        {dismissible && <button type="button" className="doc-preview-close" onClick={onClose} aria-label="Đóng">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M6 6L18 18M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>}
      </div>
      <div className="doc-preview-body doc-preview-body--content">{children}</div>
      <div className="dialog-feedback" />
    </dialog>
  );
}
