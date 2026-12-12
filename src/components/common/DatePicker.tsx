import { useEffect, useRef, useState } from "react";
import "./DatePicker.css";

interface DatePickerProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  invalid?: boolean;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  min?: string;
}

function displayDate(isoDate: string) {
  return isoDate.split("-").reverse().join("/");
}

function parseDate(text: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!match || match[3] === "0000") return "";
  const iso = [match[3], match[2], match[1]].join("-");
  const date = new Date(iso + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : "";
}

export function DatePicker({ invalid, onChange, value, min, name, "aria-describedby": describedBy, "aria-invalid": ariaInvalid, ...props }: DatePickerProps) {
  const [draft, setDraft] = useState<{ source: string; text: string }>();
  const visible = draft?.source === value ? draft.text : displayDate(value);
  const textInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const parsed = parseDate(visible);
    const message = !visible || (parsed && (!min || parsed >= min)) ? "" :
      parsed && min ? "Chọn ngày từ " + displayDate(min) :
        "Nhập ngày hợp lệ theo định dạng dd/mm/yyyy.";
    textInput.current?.setCustomValidity(message);
  }, [visible, min]);

  function selectDate(iso: string) {
    setDraft(undefined);
    textInput.current?.setCustomValidity("");
    onChange(iso);
  }

  return (
    <div className="date-picker">
      <input {...props} ref={textInput} type="text" inputMode="numeric" placeholder="dd/mm/yyyy"
        autoComplete="off" className="date-picker-input" value={visible}
        aria-invalid={invalid || ariaInvalid || undefined} aria-describedby={describedBy}
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, "").slice(0, 8);
          const text = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join("/");
          const parsed = parseDate(text);
          const next = parsed && (!min || parsed >= min) ? parsed : "";
          setDraft({ source: next, text });
          onChange(next);
        }} />
      {name && <input type="hidden" name={name} value={value} />}
      <span className="date-picker-calendar">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <rect x="4" y="6" width="16" height="14" rx="2" /><path d="M8 4v4m8-4v4M4 10h16" />
        </svg>
        <input type="date" aria-label="Mở lịch chọn ngày" value={value} min={min}
          onClick={(event) => {
            try {
              event.currentTarget.showPicker?.();
            } catch { /* The browser can open its picker through the native control. */ }
          }}
          onChange={(event) => selectDate(event.target.value)} />
      </span>
    </div>
  );
}
