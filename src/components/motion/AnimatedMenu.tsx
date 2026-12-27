import { useLayoutEffect, useRef, type ReactNode } from "react";
import { motion, useIsPresent } from "motion/react";
import { smooth } from "./springs";

export function AnimatedMenu({ children, notification = false, busy }: {
  children: ReactNode; notification?: boolean; busy?: boolean;
}) {
  const present = useIsPresent();
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const menu = ref.current;
    const anchor = menu?.parentElement;
    if (!menu || !anchor || notification || !present) return;
    function place() {
      if (!menu || !anchor) return;
      const box = anchor.getBoundingClientRect();
      const above = box.top - 16;
      const below = window.innerHeight - box.bottom - 16;
      const flip = below < 300 && above > below;
      const alignRight = !!anchor.closest(".table-pagination-size");
      const width = Math.min(window.innerWidth - 24, Math.max(box.width, alignRight ? 132 : 220));
      const left = Math.max(12, Math.min(window.innerWidth - width - 12, alignRight ? box.right - width : box.left));
      Object.assign(menu.style, {
        top: flip ? "auto" : "calc(100% + 6px)", bottom: flip ? "calc(100% + 6px)" : "auto",
        minInlineSize: "0", width: width + "px", left: left - box.left + "px", right: "auto",
        maxHeight: Math.max(100, flip ? above : below) + "px",
        transformOrigin: (box.left + box.width / 2 - left) + "px " + (flip ? "bottom" : "top"),
      });
    }
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [notification, present]);
  const Popover = notification ? motion.section : motion.div;
  return <Popover ref={ref} className={notification ? "notification-panel" : "searchable-select-popover"}
    id={notification ? "notification-panel" : undefined} aria-label={notification ? "Danh sách thông báo" : undefined}
    aria-busy={busy} inert={!present} aria-hidden={!present || undefined}
    initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0, scale: 0.96 }} transition={{ ...smooth, opacity: { duration: 0.12 } }}>
    {children}
  </Popover>;
}
