import { Skeleton } from "../../components/motion/SkeletonHandoff";
import { isAxiosError } from "axios";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useConfirm } from "../../hooks/useConfirm";
import { chatbotService, readChatReply } from "../../services/chatbotService";
import { classService } from "../../services/classService";
import type { ChatAction, ChatMessage, ChatSession } from "../../types/chatbot.types";
import type { ClassEntity } from "../../types/class.types";
import "./ChatbotPage.css";

const SESSION_PAGE = 20;
const MESSAGE_PAGE = 30;
const suggestions = {
  STUDENT: ["Lịch học sắp tới ở đâu?", "Tôi xem quiz chưa làm ở đâu?", "Chỉ tôi cách mở học liệu", "Tôi xem học phí ở đâu?"],
  TEACHER: ["Tôi xem lịch dạy ở đâu?", "Tôi mở trang soạn quiz ở đâu?", "Tôi xem kết quả quiz theo lớp ở đâu?", "Tôi mở học liệu của lớp ở đâu?"],
};

function actionLink(action: ChatAction | null | undefined, teacher: boolean) {
  if (!action) return null;
  const route = teacher
    ? /^\/tutor(?:\/classes(?:\/\d+)?|\/quizzes\/(?:new|results))?$/
    : /^\/student(?:#pending-quizzes|\/classes(?:#upcoming-schedule|\/\d+\/(?:materials|quizzes))?|\/tuition|\/certificates)?$/;
  if (!route.test(action.path)) return null;
  return <Link className="chat-action" to={action.path}>{action.label} <span aria-hidden="true">↗</span></Link>;
}

async function errorText(error: unknown, fallback: string) {
  if (!isAxiosError(error)) return error instanceof Error ? error.message : fallback;
  const data = error.response?.data;
  if (data instanceof ReadableStream) {
    const body = await new Response(data).json().catch(() => null);
    return body?.message || fallback;
  }
  return data?.message || fallback;
}

export function ChatbotPage() {
  const { user } = useAuth();
  const confirm = useConfirm();
  const teacher = user?.role === "TEACHER";
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [sessionsPage, setSessionsPage] = useState(0);
  const [moreSessions, setMoreSessions] = useState(false);
  const [sessionsState, setSessionsState] = useState<"loading" | "ready" | "error">("loading");
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [moreMessages, setMoreMessages] = useState(false);
  const [classes, setClasses] = useState<ClassEntity[]>([]);
  const [classId, setClassId] = useState("");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [busy, setBusy] = useState(false);
  const [turn, setTurn] = useState<{ question: string; reply: string; retryId?: string } | null>(null);
  const activeOperation = useRef<AbortController | null>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const previousHeight = useRef<number | null>(null);
  const stickToBottom = useRef(true);

  useEffect(() => {
    const controller = new AbortController();
    void chatbotService.getSessions(0, SESSION_PAGE, controller.signal).then((list) => {
      setSessions((current) => [...current, ...list.filter((item) => !current.some((saved) => saved.id === item.id))]);
      setMoreSessions(list.length === SESSION_PAGE);
      setSessionsState("ready");
    }).catch(() => { if (!controller.signal.aborted) setSessionsState("error"); });
    void classService.getMyClasses().then((list) => {
      if (!controller.signal.aborted) setClasses(list);
    }).catch(() => undefined);
    return () => {
      controller.abort();
      activeOperation.current?.abort();
      activeOperation.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const box = transcript.current;
    if (!box) return;
    if (previousHeight.current !== null) {
      box.scrollTop += box.scrollHeight - previousHeight.current;
      previousHeight.current = null;
    } else if (stickToBottom.current) {
      box.scrollTop = box.scrollHeight;
    }
  }, [messages, turn]);

  async function operate(run: (signal: AbortSignal) => Promise<void>, fallback: string) {
    if (activeOperation.current) return;
    const controller = new AbortController();
    activeOperation.current = controller;
    setBusy(true);
    setError("");
    setAnnouncement("");
    try {
      await run(controller.signal);
    } catch (cause) {
      const message = await errorText(cause, fallback);
      if (!controller.signal.aborted) setError(message);
    } finally {
      if (activeOperation.current === controller) {
        activeOperation.current = null;
        setBusy(false);
        setTurn(null);
      }
    }
  }

  function loadSessions(page: number) {
    void operate(async (signal) => {
      const list = await chatbotService.getSessions(page, SESSION_PAGE, signal);
      setSessions((current) => page === 0 ? list : [...current, ...list.filter((item) => !current.some((saved) => saved.id === item.id))]);
      setMoreSessions(list.length === SESSION_PAGE);
      setSessionsPage(page);
      setSessionsState("ready");
    }, "Không tải được lịch sử trò chuyện.");
  }

  function openSession(id: number, before?: number) {
    void operate(async (signal) => {
      const history = await chatbotService.getHistory(id, before, MESSAGE_PAGE, signal);
      if (before && transcript.current) previousHeight.current = transcript.current.scrollHeight;
      if (!before) stickToBottom.current = true;
      if (id !== sessionId) setDraft("");
      setSessionId(id);
      setMessages((existing) => before ? [...history, ...existing] : history);
      setMoreMessages(history.length === MESSAGE_PAGE);
    }, "Không tải được tin nhắn.");
  }

  function newChat() {
    if (activeOperation.current) return;
    resetChat();
    composer.current?.focus();
  }

  function resetChat() {
    setSessionId(null);
    setMessages([]);
    setMoreMessages(false);
    setDraft("");
    setError("");
    setAnnouncement("");
  }

  async function removeSession(id: number) {
    if (!await confirm({
      title: "Xóa cuộc trò chuyện?",
      message: "Toàn bộ tin nhắn trong cuộc trò chuyện này sẽ bị xóa.",
      confirmText: "Xóa cuộc trò chuyện",
      requireHold: true,
      danger: true,
    })) return;
    void operate(async (signal) => {
      await chatbotService.deleteSession(id, signal);
      setSessions((current) => current.filter((item) => item.id !== id));
      if (id === sessionId) resetChat();
      setMoreSessions(false);
      const list = await chatbotService.getSessions(0, SESSION_PAGE, signal).catch(() => null);
      if (signal.aborted) return;
      if (list === null) {
        setSessionsState("error");
        return;
      }
      setSessions(list);
      setSessionsPage(0);
      setMoreSessions(list.length === SESSION_PAGE);
    }, "Không xóa được cuộc trò chuyện.");
  }

  function send(content: string, retryId?: string) {
    const question = content.trim();
    if (messages.some((item) => item.status === "PROCESSING") || (!retryId && !question) || question.length > 4000) return;
    void operate(async (signal) => {
      let id = sessionId;
      if (id === null) {
        const session = await chatbotService.createSession(Array.from(question).slice(0, 56).join(""), signal);
        id = session.id;
        setSessions((current) => [session, ...current.filter((item) => item.id !== session.id)]);
        setSessionId(id);
      }
      const requestId = retryId ?? crypto.randomUUID();
      if (!retryId) setDraft("");
      stickToBottom.current = true;
      setTurn({ question, reply: "", retryId });
      setAnnouncement("Đang trả lời…");
      let reply = "";
      try {
        const stream = retryId
          ? await chatbotService.retryMessage(id, requestId, signal)
          : await chatbotService.sendMessage(id, { requestId, content: question, classId: classId ? Number(classId) : undefined }, signal);
        const result = await readChatReply(stream, (delta) => {
          reply += delta;
          setTurn({ question, reply, retryId });
        });
        // Keep the completed answer visible even if the history refresh fails.
        const answer: ChatMessage = {
          id: result.messageId, role: "ASSISTANT", content: reply, status: "COMPLETED",
          requestId, createdAt: new Date().toISOString(), action: result.action ?? null,
        };
        setMessages((existing) => retryId
          ? existing.map((item) => item.id === answer.id ? answer : item)
          : [...existing, { ...answer, id: -answer.id, role: "USER", content: question, action: null }, answer]);
        setTurn(null);
        setAnnouncement("Đã nhận câu trả lời.");
      } catch (cause) {
        if (!signal.aborted) {
          const history = await chatbotService.getHistory(id, undefined, MESSAGE_PAGE, signal).catch(() => null);
          if (history) {
            setMessages((existing) => [...existing.filter((item) => item.id > 0 && item.id < (history[0]?.id ?? 0)), ...history]);
            if (!retryId && !history.some((item) => item.requestId === requestId)) {
              setDraft((current) => current || question);
            }
            if (history.some((item) => item.requestId === requestId && item.role === "ASSISTANT" && item.status === "COMPLETED")) {
              setAnnouncement("Đã nhận câu trả lời.");
              return;
            }
          }
        }
        throw cause;
      }
      const history = await chatbotService.getHistory(id, undefined, MESSAGE_PAGE, signal).catch(() => null);
      if (history) {
        setMessages((existing) => [...existing.filter((item) => item.id > 0 && item.id < (history[0]?.id ?? 0)), ...history]);
        if (history.length === MESSAGE_PAGE) setMoreMessages(true);
      }
      setSessions((current) => {
        const session = current.find((item) => item.id === id);
        return session ? [session, ...current.filter((item) => item.id !== id)] : current;
      });
    }, "Không gửi được tin nhắn. Vui lòng thử lại.");
  }

  const selected = sessions.find((item) => item.id === sessionId);
  const processing = messages.some((item) => item.status === "PROCESSING");
  const visibleMessages = turn?.retryId
    ? messages.filter((item) => item.role !== "ASSISTANT" || item.requestId !== turn.retryId)
    : messages;

  return (
    <div className="chat-page">
      <header className="chat-heading">
        <p>{teacher ? "Dành cho giáo viên" : "Dành cho học viên"}</p>
        <h1>Trợ giảng AI</h1>
        <span>{teacher ? "Soạn bài, chuẩn bị quiz và tìm nhanh công cụ dạy học." : "Hỏi về tiếng Anh và tìm nhanh học liệu, quiz hoặc lịch học."}</span>
      </header>
      <div className="chat-workspace">
        <aside className="chat-history" aria-label="Lịch sử trò chuyện">
          <div className="chat-history-heading">
            <h2>Cuộc trò chuyện</h2>
            <button type="button" className="chat-button chat-primary" onClick={newChat} disabled={busy}>
              <span aria-hidden="true">＋</span> Cuộc trò chuyện mới
            </button>
          </div>
          <div className="chat-sessions">
            {sessionsState === "loading" && <Skeleton label="Đang tải lịch sử…" shape="compact" />}
            {sessionsState === "error" && <button className="chat-button" disabled={busy} onClick={() => loadSessions(0)}>Tải lại lịch sử</button>}
            {sessionsState === "ready" && !sessions.length && <p>Chưa có cuộc trò chuyện.</p>}
            <ul>
              {sessions.map((session) => (
                <li key={session.id}>
                  <button type="button" aria-current={session.id === sessionId ? "true" : undefined}
                    onClick={() => openSession(session.id)} disabled={busy}>{session.title}</button>
                </li>
              ))}
            </ul>
            {moreSessions && <button className="chat-button" disabled={busy} onClick={() => loadSessions(sessionsPage + 1)}>Xem thêm cuộc trò chuyện</button>}
          </div>
        </aside>
        <section className="chat-thread" aria-label="Nội dung trò chuyện">
          <div className="chat-thread-heading">
            <h2>{selected?.title ?? "Cuộc trò chuyện mới"}</h2>
            {sessionId !== null && (
              <button type="button" className="chat-button chat-delete" disabled={busy} onClick={() => void removeSession(sessionId)}>Xóa</button>
            )}
          </div>
          <div className="chat-transcript" ref={transcript} tabIndex={0} aria-label="Tin nhắn"
            onScroll={(event) => {
              const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
              stickToBottom.current = scrollHeight - scrollTop - clientHeight < 48;
            }}>
            {moreMessages && sessionId !== null && (
              <button type="button" className="chat-button chat-older" disabled={busy}
                onClick={() => openSession(sessionId, messages[0]?.id)}>Xem tin nhắn cũ hơn</button>
            )}
            {!messages.length && !turn && (
              <div className="chat-welcome">
                <div className="chat-welcome-icon" aria-hidden="true">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4v-4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" /><path d="M8 11h.01m4 0h.01m4 0h.01" />
                  </svg>
                </div>
                <h3>Bạn muốn hỏi gì hôm nay?</h3>
                <div className="chat-suggestions">
                  {suggestions[teacher ? "TEACHER" : "STUDENT"].map((suggestion) => (
                    <button type="button" key={suggestion} disabled={busy} onClick={() => send(suggestion)}>{suggestion}</button>
                  ))}
                </div>
              </div>
            )}
            <ol className="chat-messages">
              {visibleMessages.map((item) => (
                <li key={item.id} className={item.role === "USER" ? "chat-mine" : "chat-assistant"}>
                  <span>{item.role === "USER" ? "Bạn" : "Trợ giảng AI"}</span>
                  {item.content && <p>{item.content}</p>}
                  {actionLink(item.action, teacher)}
                  {(item.status === "FAILED" || item.status === "INTERRUPTED") && item.requestId && (
                    <>
                      <p>Chưa nhận được câu trả lời.</p>
                      <button type="button" className="chat-button" disabled={busy} onClick={() => send("", item.requestId!)}>Thử lại</button>
                    </>
                  )}
                  {item.status === "PROCESSING" && <p>Trợ giảng đang xử lý câu hỏi này.</p>}
                </li>
              ))}
              {turn && !turn.retryId && <li className="chat-mine"><span>Bạn</span><p>{turn.question}</p></li>}
              {turn && <li className="chat-assistant"><span>Trợ giảng AI</span><p>{turn.reply || "Đang chuẩn bị câu trả lời…"}</p></li>}
            </ol>
          </div>
          <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); send(draft); }}>
            {error && <p role="alert" className="chat-error">{error}</p>}
            {(error || processing) && sessionId !== null && (
              <button type="button" className="chat-button" disabled={busy} onClick={() => openSession(sessionId)}>Tải lại tin nhắn</button>
            )}
            {classes.length > 0 && (
              <label className="chat-class">
                Lớp liên quan
                <select value={classId} disabled={busy} onChange={(event) => setClassId(event.target.value)}>
                  <option value="">Không chọn lớp</option>
                  {classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
            )}
            <label htmlFor="chat-input">Tin nhắn</label>
            <div className="chat-input-row">
              <textarea id="chat-input" rows={2} ref={composer} value={draft} maxLength={4000} placeholder="Nhập câu hỏi của bạn…"
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" || event.shiftKey) return;
                  event.preventDefault();
                  if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                  event.currentTarget.form?.requestSubmit();
                }} />
              <button type="submit" className="chat-button chat-primary" disabled={busy || processing || !draft.trim()}>Gửi</button>
            </div>
            <div className="chat-composer-note">
              <span>Kiểm tra lại thông tin quan trọng trong câu trả lời của AI.</span>
              <span role="status">{error ? "" : announcement}</span>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
