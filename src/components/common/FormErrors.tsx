import { useEffect, useId, useRef } from "react";

interface FormErrorsProps {
  errors: Record<string, string>;
  revision: number;
  fieldId: (field: string) => string;
  headingLevel?: 2 | 3;
}

export function FormErrors({ errors, revision, fieldId, headingLevel = 3 }: FormErrorsProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    // Only a validation attempt moves focus; correcting a field never does.
    if (revision > 0) ref.current?.focus();
  }, [revision]);
  if (!Object.keys(errors).length) return null;
  return (
    <div ref={ref} className="form-error-summary" tabIndex={-1} role="alert" aria-labelledby={titleId}>
      <Heading id={titleId}>Vui lòng kiểm tra thông tin</Heading>
      <ul>{Object.entries(errors).map(([field, message]) => (
        <li key={field}><a href={`#${fieldId(field)}`} onClick={(event) => {
          event.preventDefault();
          document.getElementById(fieldId(field))?.focus();
        }}>{message}</a></li>
      ))}</ul>
    </div>
  );
}
