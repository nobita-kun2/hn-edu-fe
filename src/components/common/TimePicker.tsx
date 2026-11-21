import "./TimePicker.css";

interface TimePickerProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  invalid?: boolean;
  "aria-describedby"?: string;
  minuteStep?: number;
}

export function TimePicker({ invalid, onChange, minuteStep = 5, "aria-describedby": describedBy, ...props }: TimePickerProps) {
  return (
    <div className="time-picker">
      <input {...props} type="time" step={minuteStep * 60} className="time-picker-input"
        aria-invalid={invalid || undefined} aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
