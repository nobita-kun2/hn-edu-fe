import { Link, useNavigate } from "react-router-dom";
import "./BackButton.css";

export function BackButton({ to, label = "Quay lại" }: { to?: string; label?: string } = {}) {
  const navigate = useNavigate();

  const content = (
    <>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M15 6L9 12L15 18" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label}
    </>
  );

  return to
    ? <Link to={to} className="back-button">{content}</Link>
    : <button type="button" className="back-button" onClick={() => navigate(-1)}>{content}</button>;
}
