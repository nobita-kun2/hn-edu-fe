import "./DatePicker.css";

interface DatePickerProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  invalid?: boolean;
  "aria-describedby"?: string;
  min?: string;
}

export function DatePicker({ invalid, onChange, "aria-describedby": describedBy, ...props }: DatePickerProps) {
  return (
    <div className="date-picker">
      <input {...props} type="date" className="date-picker-input"
        aria-invalid={invalid || undefined} aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
