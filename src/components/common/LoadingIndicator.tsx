import { Skeleton } from "../motion/SkeletonHandoff";
import "./LoadingIndicator.css";

interface LoadingIndicatorProps {
  label?: string;
  shape?: "cards" | "compact" | "table";
}

export function LoadingIndicator({ label = "Đang tải...", shape = "table" }: LoadingIndicatorProps) {
  return <Skeleton label={label} shape={shape} />;
}

export function InlineSpinner({ label }: LoadingIndicatorProps) {
  return (
    <p className="loading-indicator">
      <span className="loading-spinner" aria-hidden="true" />
      {label}
    </p>
  );
}
