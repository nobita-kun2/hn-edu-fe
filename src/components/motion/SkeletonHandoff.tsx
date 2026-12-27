import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";
import { gentle } from "./springs";

type Shape = "table" | "cards" | "compact";

export function Skeleton({ shape = "table", label = "Đang tải…" }: { shape?: Shape; label?: string }) {
  return <div className={"load-shape load-" + shape} role="status">
    <span className="visually-hidden">{label}</span>
    {Array.from({ length: shape === "table" ? 5 : 3 }, (_, i) =>
      <div key={i} aria-hidden><span /><span /><span /></div>)}
  </div>;
}

// Keep the loaded subtree mounted across ordinary updates, including form edits.
export function SkeletonHandoff({ loading, children, shape, refreshing }: {
  loading: boolean; refreshing?: boolean; children: ReactNode; shape?: Shape;
}) {
  return <div className="handoff" aria-busy={loading}>
    <AnimatePresence initial={false}>
      {loading && !refreshing
        ? <motion.div key="pending" exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
            <Skeleton shape={shape} />
          </motion.div>
        : <motion.div key="ready" inert={loading} initial={{ opacity: 0 }} animate={{ opacity: loading ? 0.55 : 1 }} transition={gentle}>
            {children}
          </motion.div>}
    </AnimatePresence>
  </div>;
}
