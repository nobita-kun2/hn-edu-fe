import { motion } from "motion/react";
import { Link, useNavigate } from "react-router-dom";
import { useTheme } from "../../hooks/useTheme";
import { useAuth } from "../../hooks/useAuth";
import { ROLE_HOME_PATH } from "../../utils/constants";

export function LandingHeader({ showTeachers = false, showTestimonials = false }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const { user, isTokenValid, logout } = useAuth();
  const navigate = useNavigate();
  const isLoggedIn = Boolean(user) && isTokenValid();

  function handleAccountClick() {
    if (user && isTokenValid()) {
      navigate(ROLE_HOME_PATH[user.role] ?? "/");
      return;
    }
    // Token expired while the user was on this page — clear the stale session.
    logout();
    navigate("/login");
  }

  return (
    <header>
      <div className="wrap nav">
        <Link className="brand" to="/">
          <span className="brand-mark">
            <img src="/brand-logo.webp" alt="" />
          </span>
          HNEdu
        </Link>
        <nav className="nav-links" aria-label="Điều hướng chính">
          <Link to="/#courses">Khoá học</Link>
          {showTeachers && <Link to="/#teachers">Giáo viên</Link>}
          {showTestimonials && <Link to="/#testimonials">Chia sẻ</Link>}
        </nav>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <motion.button whileTap={{ scaleX: 1.06, scaleY: 0.9 }} transition={{ type: "spring", stiffness: 500, damping: 35 }}
            className="theme-toggle"
            type="button"
            aria-label="Chuyển giao diện sáng/tối"
            title="Chuyển giao diện sáng/tối"
            onClick={toggleTheme}
          >
            {isDark ? (
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
                <path d="M20 14.5A8.5 8.5 0 119.5 4a7 7 0 1010.5 10.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            ) : (
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="2" />
                <path d="M12 2.5V5M12 19V21.5M4.2 4.2L6 6M18 18L19.8 19.8M2.5 12H5M19 12H21.5M4.2 19.8L6 18M18 6L19.8 4.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            )}
          </motion.button>
          {isLoggedIn && user ? (
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: "10px 20px", fontSize: 14 }}
              onClick={handleAccountClick}
            >
              Xin chào {user.fullName}
            </button>
          ) : (
            <Link className="btn btn-primary" to="/login" style={{ padding: "10px 20px", fontSize: 14 }}>
              Đăng nhập
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
