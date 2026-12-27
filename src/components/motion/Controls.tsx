import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { smooth, snappy } from "./springs";

export function ActivePill({ group }: { group: string }) {
  const reduced = useReducedMotion();
  return <motion.span aria-hidden className="active-pill" layoutId={reduced ? undefined : group} transition={smooth} />;
}

export function AnimatedTabs({ tabs, label }: {
  label: string;
  tabs: { title: string; content: ReactNode }[];
}) {
  const id = useId();
  const [current, setCurrent] = useState(0);
  return <>
    <div role="tablist" className="glide-tabs" aria-label={label}>
      {tabs.map(({ title }, i) => (
        <button type="button" role="tab" id={id + "tab" + i} key={i}
          aria-selected={current === i} tabIndex={current === i ? 0 : -1}
          aria-controls={id + "panel" + i} onClick={() => setCurrent(i)}
          onKeyDown={event => {
            const n = tabs.length;
            const next = ({ ArrowLeft: (i + n - 1) % n, ArrowRight: (i + 1) % n,
              Home: 0, End: n - 1 } as Record<string, number>)[event.key];
            if (next === undefined) return;
            event.preventDefault();
            setCurrent(next);
            document.getElementById(id + "tab" + next)?.focus();
          }}>
          {current === i && <ActivePill group={id} />}{title}
        </button>
      ))}
    </div>
    {tabs.map(({ content }, i) => <div role="tabpanel" key={i} hidden={current !== i}
      id={id + "panel" + i} aria-labelledby={id + "tab" + i} tabIndex={0}>
      {current === i && content}
    </div>)}
  </>;
}

export function AnimatedToggle(props: ComponentProps<"input">) {
  return <motion.span className="squash-toggle" tabIndex={-1} whileTap="press">
    <input {...props} type="checkbox" role="switch" />
    <span aria-hidden className="toggle-track">
      <motion.span initial={false} transition={snappy} animate={{ x: props.checked ? 18 : 0 }}>
        <motion.span variants={{ press: { scaleX: 1.18, scaleY: 0.85 } }} transition={snappy} />
      </motion.span>
    </span>
  </motion.span>;
}

export function ExpandableSearch(props: ComponentProps<"input">) {
  const [focused, setFocused] = useState(false);
  const expanded = focused || !!props.value;
  return <span className="expand-search">
    <motion.span aria-hidden className="search-surface" initial={false}
      animate={{ scaleX: expanded ? 1 : 0.76 }} transition={smooth} />
    <motion.span aria-hidden className="search-accent" initial={false}
      animate={{ scaleX: focused ? 1 : 0, opacity: focused ? 1 : 0 }} transition={smooth} />
    <motion.svg aria-hidden width="17" height="17" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" initial={false}
      animate={{ scale: focused ? 1.1 : 1 }} transition={snappy}>
      <circle cx="10" cy="10" r="7" /><path d="M15 15l6 6" />
    </motion.svg>
    <input {...props} type="search" onFocus={e => { setFocused(true); props.onFocus?.(e); }}
      onBlur={e => { setFocused(false); props.onBlur?.(e); }} />
  </span>;
}
