import { Skeleton } from "../../components/motion/SkeletonHandoff";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { quizService } from "../../services/quizService";
import { quizAttemptService, type Attempt } from "../../services/quizAttemptService";
import type { Quiz } from "../../types/quiz.types";
import { BackButton } from "../../components/common/BackButton";
import { useQuizIntegrity } from "../../hooks/useQuizIntegrity";
import { integrityLabels, isInspectShortcut } from "../../utils/quizIntegrity";
import "./QuizTakePage.css";

export function QuizTakePage() {
  const id = Number(useParams().quizId);
  const navigate = useNavigate();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const fullscreenRoot = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const gate = useRef(false);
  const version = useRef(0);
  const clock = useRef<{ deadline: number; received: number } | null>(null);

  function accept(next: Attempt) {
    if (next.status === "SUBMITTED") { navigate(`/student/quizzes/${id}/result`, { replace: true }); return; }
    setAttempt(next);
    clock.current = next.expiresAt ? { deadline: Date.parse(next.expiresAt) - Date.parse(next.serverTime), received: next.receivedAt } : null;
    setRemaining(clock.current ? Math.max(0, Math.ceil(clock.current.deadline / 1000)) : null);
  }

  useEffect(() => {
    let stopped = false;
    let syncing = false;
    async function sync() {
      if (gate.current || syncing) return;
      syncing = true;
      const requestedVersion = version.current;
      try {
        const next = await quizAttemptService.state(id);
        if (stopped || gate.current || requestedVersion !== version.current) return;
        if (next.status === "SUBMITTED") navigate(`/student/quizzes/${id}/result`, { replace: true });
        else {
          setAttempt(next);
          clock.current = next.expiresAt ? { deadline: Date.parse(next.expiresAt) - Date.parse(next.serverTime), received: performance.now() } : null;
          setRemaining(clock.current ? Math.max(0, Math.ceil(clock.current.deadline / 1000)) : null);
        }
        setError("");
      } catch { if (!stopped) setError("Không kết nối được server. Đáp án chưa được xác nhận lưu; hãy thử lại khi có mạng."); }
      finally { syncing = false; }
    }
    quizService.getQuizById(id).then(q => { if (!stopped) setQuiz(q); }).catch(() => { if (!stopped) setError("Không tải được đề quiz."); });
    void sync();
    const poll = window.setInterval(sync, 5000);
    const tick = window.setInterval(() => {
      const c = clock.current;
      if (c) setRemaining(Math.max(0, Math.ceil((c.deadline - (performance.now() - c.received)) / 1000)));
    }, 250);
    window.addEventListener("online", sync);
    window.addEventListener("focus", sync);
    return () => { stopped = true; clearInterval(poll); clearInterval(tick); window.removeEventListener("online", sync); window.removeEventListener("focus", sync); };
  }, [id, navigate]);

  useEffect(() => {
    const syncFullscreen = () => setFullscreen(document.fullscreenElement === fullscreenRoot.current);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  async function start() {
    if (gate.current) return;
    gate.current = true; setBusy(true);
    version.current++;
    try { accept(await quizAttemptService.start(id)); setError(""); }
    catch {
      if (document.fullscreenElement === fullscreenRoot.current) void document.exitFullscreen().catch(() => {});
      setError("Không bắt đầu được bài làm. Kiểm tra kết nối hoặc hạn nộp.");
    }
    finally { gate.current = false; setBusy(false); }
  }
  async function choose(questionId: number, choiceId: number) {
    if (gate.current) return;
    gate.current = true; setSaving(true); setSaved(false);
    version.current++;
    const previous = attempt;
    setAttempt(a => a ? { ...a, answers: a.answers.map(answer => answer.questionId === questionId ? { ...answer, selectedChoiceId: choiceId } : answer) } : a);
    try { accept(await quizAttemptService.save(id, questionId, choiceId)); setSaved(true); setError(""); }
    catch { setAttempt(previous); setError("Lưu thất bại. Lựa chọn chưa được lưu; hãy chọn lại khi có mạng."); }
    finally { gate.current = false; setSaving(false); }
  }
  async function submit() {
    if (!quiz || gate.current) return;
    gate.current = true; setBusy(true);
    try {
      await quizService.submit(id, quiz.questions.map(q => ({ questionId: q.id })));
      navigate(`/student/quizzes/${id}/result`, { replace: true });
    } catch { setError("Chưa xác nhận được kết quả nộp bài. Vui lòng thử lại."); }
    finally { gate.current = false; setBusy(false); }
  }
  const expired = remaining !== null && remaining <= 0;
  const integrityActive = attempt?.status === "IN_PROGRESS" && !expired;
  const integrity = useQuizIntegrity(id, attempt?.id ?? null, integrityActive);
  useEffect(() => {
    if (!integrityActive) return;
    const blockInspectShortcut = (event: KeyboardEvent) => {
      if (isInspectShortcut(event)) event.preventDefault();
    };
    window.addEventListener("keydown", blockInspectShortcut, true);
    return () => window.removeEventListener("keydown", blockInspectShortcut, true);
  }, [integrityActive]);
  const fullscreenSupported = document.fullscreenEnabled && typeof document.documentElement.requestFullscreen === "function";
  async function enterFullscreen() {
    try { if (fullscreenSupported && !document.fullscreenElement) await fullscreenRoot.current?.requestFullscreen(); }
    catch { /* Unsupported or denied: the learner can continue without penalty. */ }
  }
  const ready = Boolean(quiz && attempt);
  const started = attempt?.status === "IN_PROGRESS";
  return <div className="admin-page quiz-take-page" ref={fullscreenRoot}
    onContextMenu={event => { if (integrityActive) event.preventDefault(); }}>
    <header className="quiz-take-header">
      <h1>{quiz?.title ?? "Làm bài quiz"}</h1>
      {ready && started && <div className={`quiz-take-timer${expired ? " quiz-take-timer--expired" : ""}`} role="timer" aria-label="Thời gian còn lại">
        <svg className="quiz-take-timer-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 7v5l3 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div className="quiz-take-timer-content">
          <span className="quiz-take-timer-label">{remaining === null ? "Thời lượng" : "Thời gian còn lại"}</span>
          <strong className={remaining === null ? "quiz-take-timer-unlimited" : "quiz-take-timer-value"}>{remaining === null ? "Không giới hạn" : `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`}</strong>
        </div>
      </div>}
    </header>
    <div className="quiz-take-scroll" role="region" aria-label="Nội dung bài thi" tabIndex={0}>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!quiz || !attempt ? <Skeleton label="Đang tải bài làm…" shape="compact" />
        : attempt.status === "NOT_STARTED" ? <section className="admin-card">
          <h2>Sẵn sàng làm bài?</h2>
          <p>Thời lượng: {quiz.timeLimitMinutes ? `${quiz.timeLimitMinutes} phút` : "Không giới hạn"}. Thời gian bắt đầu tính khi bấm nút bên dưới. Hạn nộp của quiz có thể kết thúc bài sớm hơn.</p>
          <p>Đáp án được lưu trên máy chủ. Đóng trang hoặc tải lại không dừng đồng hồ.</p>
          <p>Trong khi làm bài, hạn chế chuyển tab, rời màn hình, thoát toàn màn hình hoặc sao chép/dán nội dung đề. Các hành vi này có thể được ghi nhận để cảnh báo, không tự động nộp bài hay trừ điểm.</p>
        </section> : <>
          {expired && <p role="status">Đã hết giờ. Máy chủ đang chấm các đáp án đã lưu; không nhận thêm đáp án.</p>}
          <p role="status">{saving ? "Đang lưu…" : saved ? "Đã lưu" : "Chỉ các lựa chọn được server xác nhận mới được tính điểm."}</p>
          {!expired && <section className="admin-card quiz-integrity-warning" aria-label="Cảnh báo làm bài">
            <p role="status" aria-live="polite">{integrity.count ? `Cảnh báo: ${integrity.last ? integrityLabels[integrity.last] : "Hành vi cần chú ý"}. Đã ghi nhận ${integrity.count} lần trên phiên trình duyệt này. Bạn vẫn có thể làm bài.` : "Hãy giữ màn hình làm bài và không sao chép/dán nội dung đề."}</p>
            {integrity.limitReached ? <p className="admin-hint">Đã đạt giới hạn ghi nhật ký của lượt thi.</p> : integrity.pending > 0 && <p className="admin-hint">{integrity.pending} cảnh báo đang chờ đồng bộ máy chủ.</p>}
            {fullscreenSupported && !fullscreen && <button type="button" className="admin-btn" onClick={() => void enterFullscreen()}>Vào toàn màn hình</button>}
          </section>}
          <div className="quiz-question-list" onCopy={() => integrity.report("COPY_ATTEMPT")} onPaste={() => integrity.report("PASTE_ATTEMPT")}>{quiz.questions.map((q, i) => <section className="admin-card quiz-question-card" key={q.id}>
            <fieldset disabled={saving || busy || expired} style={{ border: 0, padding: 0, margin: 0 }}>
              <legend>Câu {i + 1}: {q.questionText}</legend>
              <div className="quiz-choice-list">{q.choices.map(c => <label className="quiz-choice-row" key={c.id}>
                <input type="radio" name={`answer-${q.id}`} checked={attempt.answers.find(a => a.questionId === q.id)?.selectedChoiceId === c.id} onChange={() => void choose(q.id, c.id)} />{c.choiceText}
              </label>)}</div>
            </fieldset>
          </section>)}</div>
        </>}
    </div>
    <footer className="quiz-take-actions">
      <BackButton />
      {ready && (attempt?.status === "NOT_STARTED" ?
        <button type="button" className="admin-btn admin-btn--primary quiz-take-primary" disabled={busy} onClick={() => { void enterFullscreen(); void start(); }}>{busy ? "Đang bắt đầu…" : "Bắt đầu làm bài"}</button>
        : <button type="button" className="admin-btn admin-btn--primary quiz-take-primary" disabled={saving || busy || expired} onClick={() => void submit()}>
          {busy ? "Đang nộp…" : "Nộp bài"}
          {!busy && <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 12 4 4L19 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
        </button>)}
    </footer>
  </div>;
}
