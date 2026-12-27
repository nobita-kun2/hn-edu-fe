import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, animate } from "motion/react";

const holdMs = 1200;

export function HoldToConfirm({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const progress = useMotionValue(0);
  const reduced = useReducedMotion();
  const start = useRef<number | null>(null);
  const [alternative, setAlternative] = useState(false);
  const [holding, setHolding] = useState(false);
  const [ready, setReady] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const cancel = useCallback(() => {
    window.clearTimeout(timer.current);
    setReady(false);
    start.current = null;
    progress.stop();
    progress.set(0);
    setHolding(false);
  }, [progress]);
  useEffect(() => {
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", cancel);
    return () => {
      window.clearTimeout(timer.current);
      progress.stop();
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", cancel);
    };
  }, [cancel, progress]);

  // Commit on release so a cancelled gesture can never delete a record.
  return alternative ? <button autoFocus type="button" onKeyDown={e => { if (e.repeat) e.preventDefault(); }} className="admin-btn admin-btn--danger"
    onClick={onConfirm}>Xác nhận {label.toLocaleLowerCase("vi")}</button> : <>
    <button className="admin-btn admin-btn--danger hold-action" type="button"
      onContextMenu={e => e.preventDefault()} onBlur={cancel}
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0 || start.current !== null) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = performance.now();
        setHolding(true);
        timer.current = window.setTimeout(() => setReady(true), holdMs);
        if (!reduced) animate(progress, 1, { duration: holdMs / 1000, ease: "linear" });
      }}
      onPointerMove={e => {
        if (start.current === null || !e.isPrimary) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) cancel();
      }}
      onPointerCancel={cancel} onLostPointerCapture={cancel}
      onPointerUp={e => {
        if (!e.isPrimary || start.current === null) return;
        const bounds = e.currentTarget.getBoundingClientRect();
        const completed = performance.now() - start.current >= holdMs
          && e.clientX >= bounds.left && e.clientX <= bounds.right
          && e.clientY >= bounds.top && e.clientY <= bounds.bottom;
        cancel();
        if (completed) onConfirm();
      }}
      onClick={e => { if (e.detail === 0) setAlternative(true); }}>
      <motion.span aria-hidden className="motion-fill" style={{ scaleX: progress }} />
      <span style={{ visibility: holding ? "hidden" : "visible" }}>Giữ 1,2 giây để {label.toLocaleLowerCase("vi")}</span>
      {holding && <span className="progress-label">{ready ? "Thả để xác nhận" : "Đang giữ…"}</span>}
    </button>
    <button type="button" className="admin-btn admin-btn--neutral" onClick={() => setAlternative(true)}>
      Xác nhận không cần giữ
    </button>
  </>;
}
