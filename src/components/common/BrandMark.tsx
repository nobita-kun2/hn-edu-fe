import { Link } from "react-router-dom";
import "./BrandMark.css";
const logo = "/brand-logo.webp";

interface BrandMarkProps {
  to?: string;
}

export function BrandMark({ to = "/" }: BrandMarkProps) {
  return (
    <Link to={to} className="app-brand">
      <span className="app-brand-icon">
        <img src={logo} alt="" width="128" height="128" />
      </span>
      <span className="app-brand-name">HNEdu</span>
    </Link>
  );
}
