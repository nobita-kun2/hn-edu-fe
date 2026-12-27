import { useEffect, useState, type ComponentProps } from "react";
import { motion } from "motion/react";
import { snappy } from "./springs";

export function ProgressButton({ busy, percent, outcome, children, className, disabled, ...props }:
  ComponentProps<"button"> & { busy: boolean; percent?: number; outcome?: "success" | "error" }) {
  const transferring = percent !== undefined && percent < 100;
  return <button {...props} aria-busy={busy} disabled={busy || disabled} className={(className ?? "") + " progress-button"}>
    <span className="progress-caption">{children}</span>
    {!busy && outcome && <Feedback key={outcome} outcome={outcome} />}
    {busy && <>
      {transferring
        ? <motion.span aria-hidden className="motion-fill" initial={{ scaleX: 0 }}
            animate={{ scaleX: percent / 100 }} transition={snappy} />
        : <span aria-hidden className="progress-pulse" />}
      <span className="progress-label" role="status">{transferring ? percent + "%" : "Đang xử lý…"}</span>
    </>}
  </button>;
}

function Feedback({ outcome }: { outcome: "success" | "error" }) {
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setExpired(true), 1600);
    return () => window.clearTimeout(timer);
  }, []);
  return expired ? null : <motion.span role="status" className="progress-label"
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={snappy}>
    {outcome === "success" ? "✓ Xong" : "Thử lại"}
  </motion.span>;
}
