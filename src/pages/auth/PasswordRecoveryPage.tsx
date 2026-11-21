import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { isAxiosError } from "axios";
import { api } from "../../services/api";
import { BrandMark } from "../../components/common/BrandMark";
import "./LoginPage.css";

export function PasswordRecoveryPage() {
  const reset = useLocation().pathname === "/reset-password";
  const [token, setToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (reset && window.location.hash) window.history.replaceState(null, "", window.location.pathname);
  }, [reset]);
  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy) return;
    setError("");
    if (reset && password !== confirm) { setError("Mật khẩu xác nhận chưa khớp."); return; }
    if (reset && new TextEncoder().encode(password).length > 72) { setError("Mật khẩu quá dài (tối đa 72 byte UTF-8)."); return; }
    setBusy(true);
    try {
      await api.post(reset ? "/auth/reset-password" : "/auth/forgot-password", reset ? { token, newPassword: password } : { email: email.trim() });
      setDone(true); setPassword(""); setConfirm(""); setToken("");
    } catch (ex) {
      setError(isAxiosError(ex) && ex.response?.data?.code === "1057"
        ? "Liên kết đã hết hạn, đã được sử dụng hoặc không hợp lệ. Hãy yêu cầu một liên kết mới."
        : "Chưa thực hiện được yêu cầu. Kiểm tra thông tin và kết nối rồi thử lại.");
    } finally { setBusy(false); }
  }
  return <div className="auth-screen"><div className="auth-card">
    <BrandMark /><h1>{reset ? "Đặt mật khẩu mới" : "Quên mật khẩu"}</h1>
    {done ? <div role="status">
      <p>{reset ? "Mật khẩu đã được cập nhật. Hãy đăng nhập lại; các phiên cũ đã mất hiệu lực." : "Nếu email phù hợp với tài khoản đang hoạt động, yêu cầu đã được tiếp nhận. Hãy kiểm tra hộp thư và thư rác. Bạn có thể yêu cầu lại sau ít nhất một phút."}</p>
    </div> : reset && !token ? <p className="form-error" role="alert">Thiếu token khôi phục. Hãy mở đúng liên kết trong email hoặc yêu cầu liên kết mới.</p>
      : <form className="auth-form" onSubmit={e => void submit(e)}>
        <p className="auth-subtitle">{reset ? "Liên kết dùng một lần, hiệu lực 15 phút. Mật khẩu cần ít nhất 8 ký tự." : "Nhập email tài khoản HNEdu để nhận liên kết đặt lại mật khẩu."}</p>
        {reset ? <>
          <div className="auth-field"><label htmlFor="new-password">Mật khẩu mới</label>
            <input id="new-password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required value={password} onChange={e => setPassword(e.target.value)} disabled={busy} /></div>
          <div className="auth-field"><label htmlFor="confirm-password">Nhập lại mật khẩu mới</label>
            <input id="confirm-password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required value={confirm} onChange={e => setConfirm(e.target.value)} disabled={busy} /></div>
        </> : <div className="auth-field"><label htmlFor="recovery-email">Email tài khoản</label>
          <input id="recovery-email" type="email" autoComplete="email" maxLength={255} required value={email} onChange={e => setEmail(e.target.value)} disabled={busy} /></div>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Đang xử lý…" : reset ? "Cập nhật mật khẩu" : "Gửi yêu cầu khôi phục"}</button>
      </form>}
    <p className="auth-footer"><Link to="/login">Về đăng nhập</Link>{reset && <> · <Link to="/forgot-password">Yêu cầu liên kết mới</Link></>}</p>
  </div></div>;
}
