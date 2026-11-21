import { useEffect, useRef, useState } from "react";
import { Client } from "@stomp/stompjs";
import { useAuth } from "./useAuth";
import { getValidAccessToken } from "../services/api";
import { isRefreshTokenValid } from "../utils/tokenStorage";
import { notificationService, type NotificationItem } from "../services/notificationService";

export function useNotifications() {
  const { user } = useAuth();
  const userId = user?.id;
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [connected, setConnected] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const syncRef = useRef<() => Promise<void>>(async () => {});
  const pages = useRef(1);

  useEffect(() => {
    if (!userId) return;
    let stopped = false;
    let pending = false;
    let running: Promise<void> | null = null;
    pages.current = 1;
    async function sync() {
      pending = true;
      if (running) return running;
      running = (async () => {
        while (pending && !stopped) {
          pending = false;
          setLoading(true);
          try {
            const results = [];
            // Keep the latest page and badge together; deduplicate page boundaries.
            for (let p = 0; p < pages.current; p++) results.push(await notificationService.list(p));
            if (stopped) return;
            const unique = new Map(results.flatMap(r => r.items).map(n => [n.id, n]));
            setItems([...unique.values()].sort((a, b) => b.id - a.id));
            setUnread(results[0].unreadCount);
            setHasMore(results[0].totalPages > pages.current);
            setError(false);
          } catch {
            if (!stopped) setError(true);
          } finally {
            if (!stopped) setLoading(false);
          }
        }
      })();
      try { await running; } finally { running = null; }
    }
    syncRef.current = sync;
    const apiBase = new URL(import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8080/api", window.location.origin);
    const socketUrl = import.meta.env.VITE_WS_URL ?? `${apiBase.protocol === "https:" ? "wss:" : "ws:"}//${apiBase.host}/ws`;
    const client = new Client({
      brokerURL: socketUrl,
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      connectionTimeout: 10000,
      beforeConnect: async () => {
        while (!stopped && client.active) {
          try {
            client.connectHeaders = { Authorization: `Bearer ${await getValidAccessToken()}` };
            return;
          } catch {
            if (!stopped) { setConnected(false); setError(true); }
            if (!isRefreshTokenValid()) { await client.deactivate(); return; }
            await new Promise(resolve => window.setTimeout(resolve, 5000));
          }
        }
      },
      onConnect: () => {
        if (stopped) return;
        client.subscribe("/user/queue/notifications", () => { void sync(); });
        setConnected(true);
        void sync();
      },
      onWebSocketClose: () => { if (!stopped) setConnected(false); },
      onStompError: () => { if (!stopped) setConnected(false); },
    });
    const recover = () => { if (document.visibilityState === "visible") void sync(); };
    const storage = (event: StorageEvent) => {
      if (event.key === "token" && !event.newValue) { void client.deactivate(); setItems([]); setUnread(0); }
      if (event.key === "user" && event.newValue !== event.oldValue) {
        // Re-read authentication if another tab logs in as a different account.
        const nextUser = localStorage.getItem("user");
        if (!nextUser || JSON.parse(nextUser).id !== userId) {
          void client.deactivate();
          setItems([]); setUnread(0);
          window.location.reload();
        }
      }
    };
    document.addEventListener("visibilitychange", recover);
    window.addEventListener("online", recover);
    window.addEventListener("storage", storage);
    // Reconcile missed frames (including the short subscribe/REST race).
    // WebSocket remains the immediate delivery path; database is authoritative.
    const reconcile = window.setInterval(recover, 60000);
    void sync();
    client.activate();
    return () => {
      stopped = true;
      syncRef.current = async () => {};
      void client.deactivate();
      document.removeEventListener("visibilitychange", recover);
      window.removeEventListener("online", recover);
      window.removeEventListener("storage", storage);
      window.clearInterval(reconcile);
    };
  }, [userId]);

  return {
    items, unread, loading, error, connected, hasMore,
    refresh: () => syncRef.current(),
    more: () => { pages.current++; return syncRef.current(); },
    read: async (id: number) => { await notificationService.read(id); await syncRef.current(); },
    readAll: async () => { await notificationService.readAll(); await syncRef.current(); },
  };
}
