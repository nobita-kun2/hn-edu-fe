import { ExpandableSearch } from "../motion/Controls";
import { AnimatedMenu } from "../motion/AnimatedMenu";
import { AnimatePresence } from "motion/react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import "./SearchableSelect.css";

import { normalizeSearch } from "../../utils/search";

export interface SearchableSelectOption { value: string; label: string; }
interface SearchableSelectProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
  invalid?: boolean;
  allowClear?: boolean;
  ignoreAccents?: boolean;
  "aria-describedby"?: string;
  "aria-label"?: string;
}

export function SearchableSelect({ id, name, value, onChange, options,
  placeholder = "-- Chọn --", searchPlaceholder = "Tìm kiếm...", emptyLabel = "Không tìm thấy kết quả.",
  disabled, invalid, allowClear = true, ignoreAccents = false, "aria-describedby": describedBy, "aria-label": label }: SearchableSelectProps) {
  const uid = useId();
  const triggerId = id ?? `${uid}-trigger`;
  const listId = `${uid}-list`;
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const selected = options.find(o => o.value === value);
  const all = allowClear ? [{ value: "", label: placeholder }, ...options] : options;
  const searchText = (text: string) => ignoreAccents ? normalizeSearch(text) : text.toLocaleLowerCase("vi");
  const queryText = searchText(query.trim());
  const filtered = all.filter(o => searchText(o.label).includes(queryText));
  const active = Math.min(activeIndex, Math.max(0, filtered.length - 1));

  useEffect(() => {
    if (!isOpen) return;
    searchRef.current?.focus();
    const outside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, isOpen, listId]);

  function close(restore = false) {
    setIsOpen(false);
    if (restore) triggerRef.current?.focus();
  }
  function open() {
    if (disabled) return;
    setQuery("");
    setActiveIndex(Math.max(0, all.findIndex(o => o.value === value)));
    setIsOpen(true);
  }
  function select(next: string) { onChange(next); close(true); }
  function navigate(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (["ArrowDown", "ArrowUp", "Home", "End", "Enter", "Escape"].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (event.key === "ArrowDown") setActiveIndex(Math.min(active + 1, filtered.length - 1));
    if (event.key === "ArrowUp") setActiveIndex(Math.max(active - 1, 0));
    if (event.key === "Home") setActiveIndex(0);
    if (event.key === "End") setActiveIndex(Math.max(0, filtered.length - 1));
    if (event.key === "Enter" && filtered[active]) select(filtered[active].value);
    if (event.key === "Escape") close(true);
    if (event.key === "Tab") requestAnimationFrame(() => close());
  }

  return (
    <div className={`searchable-select${disabled ? " searchable-select--disabled" : ""}`} ref={rootRef}>
      {name && <input type="hidden" name={name} value={value} />}
      <button ref={triggerRef} type="button" id={triggerId} className="searchable-select-trigger"
        aria-label={label} aria-invalid={invalid || undefined} aria-describedby={[describedBy, `${uid}-value`].filter(Boolean).join(" ")}
        aria-expanded={isOpen} aria-controls={isOpen ? listId : undefined} aria-haspopup="listbox" disabled={disabled}
        onClick={() => isOpen ? close() : open()} onKeyDown={event => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); open(); }
        }}>
        <span id={`${uid}-value`} className={selected ? "" : "searchable-select-placeholder"}>{selected?.label ?? placeholder}</span>
      </button>
      <svg className="searchable-select-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M6 9L12 15L18 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {allowClear && selected && !disabled && <button type="button" className="searchable-select-clear-btn"
        aria-label="Xoá lựa chọn" onClick={() => select("")}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 6L18 18M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>}
      <AnimatePresence>{isOpen && <AnimatedMenu>
        <ExpandableSearch ref={searchRef} type="search" role="combobox" aria-label={label ? `Tìm ${label}` : searchPlaceholder}
          aria-expanded="true" aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={filtered.length ? `${listId}-${active}` : undefined}
          className="searchable-select-search" placeholder={searchPlaceholder} value={query}
          onKeyDown={navigate} onChange={event => { setQuery(event.target.value); setActiveIndex(0); }} />
        <div id={listId} className="searchable-select-options" role="listbox" aria-labelledby={triggerId}>
          {filtered.map((option, index) => <div key={option.value} id={`${listId}-${index}`} role="option"
            aria-selected={option.value === value} tabIndex={-1}
            className={`searchable-select-option${option.value === value ? " searchable-select-option--selected" : ""}${index === active ? " searchable-select-option--active" : ""}`}
            onPointerDown={event => event.preventDefault()} onClick={() => select(option.value)}>{option.label}</div>)}
        </div>
        {!filtered.length && <p className="searchable-select-empty" role="status">{emptyLabel}</p>}
      </AnimatedMenu>}</AnimatePresence>
    </div>
  );
}
