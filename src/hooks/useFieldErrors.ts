import { useId, useRef, useState } from "react";

export function useFieldErrors() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [revision, setRevision] = useState(0);
  const scope = useId();
  const ids = useRef(new Map<string, string>());
  const errorId = (field: string) => `${scope}-${field}-error`;
  const fieldId = (field: string) => ids.current.get(field) ?? `${scope}-${field}`;

  function fieldProps(field: string, id?: string) {
    ids.current.set(field, id ?? `${scope}-${field}`);
    return {
      id: fieldId(field), name: field,
      "aria-invalid": Boolean(errors[field]) || undefined,
      "aria-describedby": errors[field] ? errorId(field) : undefined,
    };
  }

  function setError(field: string, message: string) {
    setErrors((prev) => ({ ...prev, [field]: message }));
    setRevision((value) => value + 1);
  }

  function clearError(field: string) {
    setErrors((prev) => {
      if (!(field in prev)) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function clearAll() {
    setErrors({});
  }

  return { errors, setError, clearError, clearAll, fieldProps, errorId, fieldId, revision };
}
