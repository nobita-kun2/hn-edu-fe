import { FormErrors } from "../../components/common/FormErrors";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authService } from "../../services/authService";
import { useAuth } from "../../hooks/useAuth";
import { useFieldErrors } from "../../hooks/useFieldErrors";
import { BrandMark } from "../../components/common/BrandMark";
import { ROLE_HOME_PATH } from "../../utils/constants";
import "./LoginPage.css";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { errors: fieldErrors, setError: setFieldError, clearError: clearFieldError, clearAll: clearFieldErrors, fieldProps, errorId, fieldId, revision } =
    useFieldErrors();

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    clearFieldErrors();

    let hasError = false;
    if (!username.trim()) {
      setFieldError("username", "Vui lòng nhập email.");
      hasError = true;
    }
    if (!password) {
      setFieldError("password", "Vui lòng nhập mật khẩu.");
      hasError = true;
    }
    if (hasError) return;

    setIsSubmitting(true);
    try {
      const auth = await authService.login({ username, password });
      login(
        { id: auth.userId, username: auth.username, fullName: auth.fullName, role: auth.role },
        auth.token,
        auth.expiresInMs,
        auth.refreshToken,
        auth.refreshExpiresInMs
      );
      navigate(ROLE_HOME_PATH[auth.role] ?? "/", { replace: true });
    } catch {
      // Error message is already surfaced globally by the API toast.
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <BrandMark />

        <h1>Đăng nhập</h1>
        <p className="auth-subtitle">Đăng nhập để tiếp tục vào lớp học, Quiz và bảng điểm của bạn.</p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <FormErrors errors={fieldErrors} fieldId={fieldId} revision={revision} headingLevel={2} />
          <div className="auth-field">
            <label htmlFor="login-username">Email</label>
            <input

              type="text"
              autoComplete="username"
              placeholder="ban@email.com"
              value={username}
              {...fieldProps("username", "login-username")}
              onChange={(e) => {
                setUsername(e.target.value);
                clearFieldError("username");
              }}
              required />

            {fieldErrors.username && <p id={errorId("username")} className="field-error">{fieldErrors.username}</p>}
          </div>

          <div className="auth-field">
            <label htmlFor="login-password">Mật khẩu</label>
            <div className="auth-password-row">
              <input

                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                {...fieldProps("password", "login-password")}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearFieldError("password");
                }}
                required />
              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {showPassword ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M3 3L21 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    <path
                      d="M10.6 10.7A2.5 2.5 0 0013.3 13.4M6.6 6.7C4.4 8.1 2.7 10 1.5 12c1.9 3.3 5.4 6.5 10.5 6.5 1.8 0 3.4-.4 4.8-1.1M9.9 4.7A9.6 9.6 0 0112 4.5c5.1 0 8.6 3.2 10.5 6.5-.6 1-1.3 2-2.2 2.9"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M1.5 12C3.4 8.7 6.9 5.5 12 5.5S20.6 8.7 22.5 12C20.6 15.3 17.1 18.5 12 18.5S3.4 15.3 1.5 12Z"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                    <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
                  </svg>
                )}
              </button>
            </div>

            {fieldErrors.password && <p id={errorId("password")} className="field-error">{fieldErrors.password}</p>}
          </div>

          <button className="auth-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting && <span className="auth-spinner" aria-hidden="true" />}
            {isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>
        </form>

        <p className="auth-footer">
          <Link to="/forgot-password">Quên mật khẩu?</Link>
        </p>
        <p className="auth-footer">
          Chưa có tài khoản? <Link to="/#enroll">Đăng ký ngay</Link>
        </p>
        <Link to="/" className="auth-back">
          ← Về trang chủ
        </Link>
      </div>
    </div>
  );
}
