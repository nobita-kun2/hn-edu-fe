import { Skeleton } from "../motion/SkeletonHandoff";
import { AnimatedMenu } from "../motion/AnimatedMenu";
import { AnimatePresence } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useNotifications } from "../../hooks/useNotifications";
import "./NotificationBell.css";

export function NotificationBell() {
  const inbox = useNotifications();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    function outside(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setIsOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") { setIsOpen(false); buttonRef.current?.focus(); }
    }
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [isOpen]);

  async function act(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setActionError(false);
    try { await action(); } catch { setActionError(true); } finally { setBusy(false); }
  }

  return (
    <div className="notification-bell" ref={rootRef}>
      <button type="button" ref={buttonRef} className="app-header-theme-btn notification-bell-btn"
        aria-label={`Thông báo, ${inbox.unread} chưa đọc`} aria-expanded={isOpen}
        aria-controls="notification-panel" onClick={() => { setIsOpen(v => !v); if (!isOpen) void inbox.refresh(); }}>
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 9.5C6 6.5 8.2 4.5 12 4.5S18 6.5 18 9.5c0 4.5 1.5 5.5 1.5 6.5H4.5C4.5 15 6 14 6 9.5Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M10 19.5c.4.7 1.1 1 2 1s1.6-.3 2-1" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
        {inbox.unread > 0 && <span className="notification-bell-badge" aria-hidden="true">{inbox.unread > 99 ? "99+" : inbox.unread}</span>}
      </button>
      <span className="notification-sr-only" role="status" aria-atomic="true">{inbox.unread} thông báo chưa đọc</span>
      <AnimatePresence>{isOpen && (
        <AnimatedMenu notification busy={inbox.loading || busy}>
          <div className="notification-panel-header">
            <h3>Thông báo</h3>
            {inbox.unread > 0 && <button type="button" className="notification-mark-all" disabled={busy}
              onClick={() => void act(inbox.readAll)}>Đọc tất cả</button>}
          </div>
          {!inbox.connected && <p className="notification-connection" role="status">Đang kết nối lại thông báo trực tiếp…</p>}
          {(inbox.error || actionError) && <div className="notification-feedback" role="alert">
            <p>Không thể cập nhật thông báo. Vui lòng thử lại.</p>
            <button type="button" className="notification-mark-all" disabled={inbox.loading}
              onClick={() => { setActionError(false); void inbox.refresh(); }}>Thử lại</button>
          </div>}
          {inbox.loading && inbox.items.length === 0 ? <Skeleton label="Đang tải thông báo…" shape="compact" />
            : !inbox.error && inbox.items.length === 0 ? <p className="notification-empty">Chưa có thông báo. Các cập nhật mới sẽ xuất hiện tại đây.</p>
            : <ul className="notification-list">
              {inbox.items.map(n => <li key={n.id}>
                <button type="button" disabled={busy} className={`notification-item ${n.readAt ? "" : "notification-item--unread"}`}
                  onClick={() => void act(async () => {
                    if (!n.readAt) await inbox.read(n.id);
                    setIsOpen(false);
                    if (n.targetPath.startsWith("/") && !n.targetPath.startsWith("//")) navigate(n.targetPath);
                  })}>
                  <span className="notification-item-dot" aria-hidden="true" />
                  <span className="notification-item-body">
                    <span className="notification-item-title">{n.title}{!n.readAt && <span className="notification-sr-only"> — Chưa đọc</span>}</span>
                    <span className="notification-item-message">{n.message}</span>
                    <time className="notification-item-time" dateTime={n.createdAt}>{new Date(n.createdAt).toLocaleString("vi-VN")}</time>
                  </span>
                </button>
              </li>)}
            </ul>}
          {inbox.hasMore && <button type="button" className="notification-mark-all notification-more" disabled={inbox.loading}
            onClick={() => void inbox.more()}>{inbox.loading ? "Đang tải…" : "Xem thêm"}</button>}
        </AnimatedMenu>
      )}</AnimatePresence>
    </div>
  );
}
