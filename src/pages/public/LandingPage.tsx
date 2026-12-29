import { Skeleton } from "../../components/motion/SkeletonHandoff";
import { Modal } from "../../components/common/Modal";
import { FormErrors } from "../../components/common/FormErrors";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTheme } from "../../hooks/useTheme";
import { useFieldErrors } from "../../hooks/useFieldErrors";
import { SearchableSelect } from "../../components/common/SearchableSelect";
import { UserAvatar } from "../../components/common/UserAvatar";
import { LandingHeader } from "./LandingHeader";
import { courseTone } from "./courseTone";
import { toYoutubeEmbedUrl } from "../../utils/youtube";
import { circularIndex, circularSlots, circularStops } from "../../utils/circularCarousel";
import { registrationRequestService } from "../../services/registrationRequestService";
import { programService } from "../../services/programService";
import { publicCourseService } from "../../services/publicCourseService";
import { publicTeacherService } from "../../services/publicTeacherService";
import { publicStatsService } from "../../services/publicStatsService";
import { testimonialService, type Testimonial } from "../../services/testimonialService";
import type { RegistrationRole } from "../../types/registration.types";
import type { Program } from "../../types/program.types";
import type { PublicCourseResponse } from "../../types/course.types";
import type { PublicTeacherResponse } from "../../types/user.types";
import type { PublicStats } from "../../types/stats.types";

import "./LandingPage.css";


const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const TEACHER_TONES = ["a", "b", "c", "d"] as const;

function TeacherCarousel({ teachers }: { teachers: PublicTeacherResponse[] }) {
  const [selected, setSelected] = useState<PublicTeacherResponse | null>(null);
  return (
    <>
      <LoopingTeacherCarousel teachers={teachers} onSelect={setSelected} dialogOpen={selected !== null} />
      {selected && (
        <Modal title={selected.fullName} className="teacher-profile-dialog" onClose={() => setSelected(null)}>
          {selected.introductionVideoUrl && <TeacherVideo url={selected.introductionVideoUrl} name={selected.fullName} />}
          <div className="teacher-profile">
            <UserAvatar avatarUrl={selected.avatarUrl} fullName={selected.fullName} className="teacher-photo" />
            <p>{selected.description?.trim() || "Giáo viên chưa cập nhật phần giới thiệu."}</p>
          </div>
        </Modal>
      )}
    </>
  );
}

const TEACHER_AUTOPLAY_MS = 5000;
const TEACHER_SLIDE_MS = 320;

function LoopingTeacherCarousel({ teachers, onSelect, dialogOpen }: {
  teachers: PublicTeacherResponse[];
  onSelect: (teacher: PublicTeacherResponse) => void;
  dialogOpen: boolean;
}) {
  const trackRef = useRef<HTMLUListElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [columns, setColumns] = useState(4);
  const measuredColumns = useRef(0);
  const [start, setStart] = useState(0);
  const [direction, setDirection] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const count = teachers.length;
  const hasPages = count > columns;
  const step = Math.min(2, columns);
  const stops = hasPages ? circularStops(count, step) : [];
  const current = circularIndex(start, count);
  const slots = circularSlots(start, count, columns, step);
  const shift = hasPages ? step * (1 + direction) : 0;

  // Match the CSS container-query breakpoints, without changing the layout
  // of the testimonial carousel which also uses the teacher-grid class.
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const measure = () => {
      const next = Number(getComputedStyle(track).getPropertyValue("--teacher-columns"));
      if (!Number.isInteger(next) || next < 1) return;
      if (measuredColumns.current === next) return;
      measuredColumns.current = next;
      setDirection(0);
      setColumns(next);
      const valid = circularStops(count, Math.min(2, next));
      setStart((index) => {
        const current = circularIndex(index, count);
        return count <= next ? 0 : valid.includes(current) ? current : current - 1;
      });
    };
    measuredColumns.current = 0;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, [count]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  // During a move, render the previous and next cards as buffers. Once the
  // transition ends, recycle the offscreen slots without animating the reset.
  useEffect(() => {
    if (!hasPages || direction === 0) return;
    const timer = window.setTimeout(() => {
      setStart((index) => index + direction * step);
      setDirection(0);
    }, reducedMotion ? 0 : TEACHER_SLIDE_MS + 20);
    return () => window.clearTimeout(timer);
  }, [direction, hasPages, step, reducedMotion]);

  useEffect(() => {
    if (!hasPages || reducedMotion || paused || hovered || focused || dialogOpen) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setDirection((moving) => moving || 1);
    }, TEACHER_AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [hasPages, reducedMotion, paused, hovered, focused, dialogOpen, step, count]);

  function move(next: number) {
    if (!hasPages) return;
    if (reducedMotion) setStart((index) => index + next * step);
    else setDirection((moving) => moving || next);
  }

  function jump(index: number) {
    setDirection(0);
    setStart(index);
  }

  return (
    <div className={`teacher-carousel${hasPages ? " teacher-carousel--paged" : ""}`}
      role="region" aria-roledescription="băng chuyền" aria-labelledby="teacher-heading"
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocus={(event) => { if (event.target.matches(":focus-visible")) setFocused(true); }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
      {hasPages && [-1, 1].map((next) => (
        <button key={next} type="button"
          className={`teacher-arrow teacher-arrow--${next < 0 ? "previous" : "next"}`}
          aria-label={`Trang giáo viên ${next < 0 ? "trước" : "sau"}`}
          aria-controls="teacher-track" onClick={() => move(next)}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
            <path d={next < 0 ? "M11.5 4 6.5 9l5 5" : "M6.5 4l5 5-5 5"}
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ))}
      <div className="teacher-loop-viewport"
        onTouchStart={(event) => {
          const touch = event.touches[0];
          touchStart.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchCancel={() => { touchStart.current = null; }}
        onTouchEnd={(event) => {
          const from = touchStart.current;
          touchStart.current = null;
          if (!from) return;
          const touch = event.changedTouches[0];
          const dx = touch.clientX - from.x;
          const dy = touch.clientY - from.y;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
        }}>
        <ul id="teacher-track" ref={trackRef} className="teacher-grid teacher-loop-track"
          aria-label="Danh sách giáo viên"
          style={{
            transform: `translateX(calc((100% + var(--teacher-gap)) * -${shift} / var(--teacher-columns)))`,
            transition: direction !== 0 && !reducedMotion ? `transform ${TEACHER_SLIDE_MS}ms ease` : "none",
          }}>
          {slots.map((slot) => {
            const index = circularIndex(slot, count);
            const teacher = teachers[index];
            const visible = !hasPages || (slot >= start && slot < start + columns);
            return (
              <li key={slot} inert={!visible} aria-hidden={!visible || undefined}
                className={`teacher-card teacher-card--${TEACHER_TONES[index % TEACHER_TONES.length]}`}>
                <article>
                  <UserAvatar avatarUrl={teacher.avatarUrl} fullName={teacher.fullName} className="teacher-photo" />
                  <div className="teacher-info">
                    <h3>{teacher.fullName}</h3>
                    {teacher.description?.trim() && <p className="teacher-description">{teacher.description}</p>}
                    <button type="button" className="teacher-profile-button"
                      aria-label={`Xem hồ sơ ${teacher.fullName}`} onClick={() => onSelect(teacher)}>
                      Xem hồ sơ <span aria-hidden="true">↗</span>
                    </button>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </div>
      {hasPages && (
        <div className="teacher-dots" role="group" aria-label="Chọn trang giáo viên">
          {stops.map((index, page) => (
            <button key={index} type="button" aria-label={`Trang giáo viên ${page + 1}`}
              aria-current={current === index ? "page" : undefined} aria-controls="teacher-track"
              onClick={() => jump(index)} />
          ))}
          {!reducedMotion && (
            <button type="button" className="teacher-autoplay-toggle" aria-controls="teacher-track"
              aria-label={paused ? "Tiếp tục tự chạy giáo viên" : "Tạm dừng tự chạy giáo viên"}
              onClick={() => setPaused((value) => !value)}>
              <span aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function TeacherVideo({ url, name }: { url: string; name: string }) {
  const embedUrl = toYoutubeEmbedUrl(url)?.replace("www.youtube.com", "www.youtube-nocookie.com");
  if (!embedUrl) return null;
  return (
    <div className="teacher-video">
      <h3>Video giới thiệu</h3>
      <iframe title={`Video giới thiệu của ${name}`} src={embedUrl}
        width={560} height={315} allow="encrypted-media; picture-in-picture" allowFullScreen />
    </div>
  );
}

function Testimonials({ items }: { items: Testimonial[] }) {
  if (!items.length) return null;
  return (
    <section id="testimonials" aria-labelledby="testimonial-heading">
      <div className="wrap">
        <div className="section-head testimonial-heading">
          <h2 id="testimonial-heading">Chia sẻ từ phụ huynh và học viên</h2>
        </div>
        <LandingCarousel id="testimonial" label="lời chia sẻ" count={items.length}>
          {items.map((item) => (
            <li key={item.id} className="testimonial-slide">
              <TestimonialCard item={item} />
            </li>
          ))}
        </LandingCarousel>
      </div>
    </section>
  );
}

function TestimonialCard({ item }: { item: Testimonial }) {
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const quote = useRef<HTMLQuoteElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const pinned = useRef(false);
  const hoverBlockedUntil = useRef(0);
  const [expanded, setExpanded] = useState(false);
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const id = `testimonial-full-${item.id}`;

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);
  useEffect(() => {
    const preview = quote.current;
    if (!preview) return;
    let active = true;
    const measure = () => {
      if (active) setTruncated(preview.scrollHeight > preview.clientHeight + 1);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(preview);
    void document.fonts.ready.then(measure);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [item.quote]);

  function open(persist: boolean) {
    window.clearTimeout(closeTimer.current);
    const overlay = panel.current;
    if (!overlay?.showPopover) {
      if (persist) setFallbackOpen(true);
      return;
    }
    if (persist) pinned.current = true;
    overlay.showPopover({ source: trigger.current ?? undefined });
  }

  function closeAfterHover() {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      if (!pinned.current && panel.current?.matches(":popover-open")) panel.current.hidePopover();
    }, 220);
  }

  return (
    <article className="testimonial-card" data-truncated={truncated}>
      {item.hasImage && (
        <img src={testimonialService.publicImage(item.id)} alt="" loading="lazy" decoding="async" />
      )}
      <div className="testimonial-content">
        <h3>{item.author}</h3>
        {item.authorContext && <p className="testimonial-context">{item.authorContext}</p>}
        <blockquote ref={quote}
          onPointerEnter={(event) => {
            if (truncated && event.pointerType === "mouse" && performance.now() >= hoverBlockedUntil.current) open(false);
          }}
          onPointerLeave={closeAfterHover}>
          {item.quote}
        </blockquote>
      </div>
      <button ref={trigger} type="button" className="testimonial-read"
        aria-label={`Đọc đầy đủ nhận xét của ${item.author}`}
        aria-controls={id} aria-expanded={expanded || fallbackOpen}
        onClick={() => open(true)} />
      <div id={id} ref={panel} className="testimonial-popover" popover="auto"
        role="region" aria-labelledby={`${id}-author`} tabIndex={0}
        onPointerEnter={() => window.clearTimeout(closeTimer.current)}
        onPointerLeave={closeAfterHover}
        onBeforeToggle={(event) => {
          if (event.newState === "closed") hoverBlockedUntil.current = performance.now() + 350;
        }}
        onToggle={(event) => {
          const visible = event.currentTarget.matches(":popover-open");
          setExpanded(visible);
          if (!visible) pinned.current = false;
        }}>
        <p id={`${id}-author`} className="testimonial-popover-author">{item.author}</p>
        {item.authorContext && <p className="testimonial-context">{item.authorContext}</p>}
        <blockquote>{item.quote}</blockquote>
      </div>
      {fallbackOpen && (
        <Modal title={item.author} onClose={() => setFallbackOpen(false)}>
          <p style={{ whiteSpace: "pre-wrap" }}>{item.quote}</p>
        </Modal>
      )}
    </article>
  );
}

function LandingCarousel({ id, label, count, children }: {
  id: string; label: string; count: number; children: ReactNode;
}) {
  const trackRef = useRef<HTMLUListElement>(null);
  const pendingPage = useRef<number | null>(null);
  const [stops, setStops] = useState([0]);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const observer = new ResizeObserver(() => {
      const columns = Number(getComputedStyle(track).getPropertyValue("--teacher-columns"));
      const limit = track.scrollWidth - track.clientWidth;
      const start = track.firstElementChild as HTMLElement | null;
      const offsets = Array.from(track.children, (card) => (card as HTMLElement).offsetLeft - (start?.offsetLeft ?? 0));
      const pages = offsets.filter((_, index) => index % columns === 0).map((offset) => Math.min(offset, limit));
      const nextStops = [...new Set(pages)];
      pendingPage.current = null;
      setStops(nextStops);
      setPage(nearestPage(nextStops, track.scrollLeft));
    });
    observer.observe(track);
    return () => observer.disconnect();
  }, [count]);

  function nearestPage(offsets: number[], position: number) {
    return offsets.reduce((closest, offset, index) =>
      Math.abs(position - offset) < Math.abs(position - offsets[closest]) ? index : closest, 0);
  }

  function goTo(index: number) {
    if (index < 0 || index >= stops.length) return;
    pendingPage.current = index;
    trackRef.current?.scrollTo({ left: stops[index] });
  }

  const hasPages = stops.length > 1;
  return (
    <div className={`teacher-carousel${hasPages ? " teacher-carousel--paged" : ""}`}
      role="region" aria-roledescription="băng chuyền" aria-labelledby={`${id}-heading`}>
      {hasPages && [-1, 1].map((direction) => (
        <button key={direction} type="button"
          className={`teacher-arrow teacher-arrow--${direction < 0 ? "previous" : "next"}`}
          aria-label={`Trang ${label} ${direction < 0 ? "trước" : "sau"}`}
          aria-controls={`${id}-track`}
          aria-disabled={direction < 0 ? page === 0 : page === stops.length - 1}
          onClick={() => goTo((pendingPage.current ?? page) + direction)}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
            <path d={direction < 0 ? "M11.5 4 6.5 9l5 5" : "M6.5 4l5 5-5 5"}
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ))}
      <ul id={`${id}-track`} className="teacher-grid" ref={trackRef} tabIndex={hasPages ? 0 : undefined}
        aria-label={`Danh sách ${label}`}
        onPointerDown={() => { pendingPage.current = null; }}
        onWheel={() => { pendingPage.current = null; }}
        onScroll={(event) => {
          const position = event.currentTarget.scrollLeft;
          setPage(nearestPage(stops, position));
          if (pendingPage.current !== null && Math.abs(stops[pendingPage.current] - position) < 2) {
            pendingPage.current = null;
          }
        }}>
        {children}
      </ul>
      {hasPages && (
        <div className="teacher-dots" role="group" aria-label={`Chọn trang ${label}`}>
          {stops.map((_, index) => (
            <button key={index} type="button" aria-label={`Trang ${label} ${index + 1}`}
              aria-current={page === index ? "page" : undefined} aria-controls={`${id}-track`}
              onClick={() => goTo(index)} />
          ))}
        </div>
      )}
    </div>
  );
}

export function LandingPage() {
  const { theme } = useTheme();
  const { hash } = useLocation();

  const [programs, setPrograms] = useState<Program[]>([]);
  const [coursesResult, setCourses] = useState<PublicCourseResponse[]>();
  const courses = coursesResult ?? [];
  const [teachersResult, setTeachers] = useState<PublicTeacherResponse[]>();
  const teachers = teachersResult ?? [];
  const [testimonialsResult, setTestimonials] = useState<Testimonial[]>();
  const testimonials = testimonialsResult ?? [];

  useEffect(() => {
    const controller = new AbortController();
    void testimonialService.published(controller.signal).then(setTestimonials).catch(() => { if (!controller.signal.aborted) setTestimonials([]); });
    return () => controller.abort();
  }, []);
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [enrollRole, setEnrollRole] = useState<RegistrationRole>("STUDENT");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [programId, setProgramId] = useState("");
  const [preferredTeacherId, setPreferredTeacherId] = useState("");
  const { errors: fieldErrors, setError: setFieldError, clearError: clearFieldError, clearAll: clearFieldErrors, fieldProps, errorId, fieldId, revision } =
    useFieldErrors();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  useEffect(() => {
    programService
      .getPrograms()
      .then(setPrograms)
      .catch(() => setPrograms([]));
  }, []);

  useEffect(() => {
    publicCourseService
      .getCourses()
      .then(setCourses)
      .catch(() => setCourses([]));
  }, []);

  useEffect(() => {
    publicStatsService
      .getStats()
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  useEffect(() => {
    publicTeacherService
      .getTeachers()
      .then(setTeachers)
      .catch(() => setTeachers([]));
  }, []);

  useEffect(() => {
    if (hash === "#enroll" || hash === "#courses" || hash === "#teachers" || hash === "#testimonials") {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    }
  }, [hash, courses.length, teachers.length, testimonials.length]);

  async function handleEnrollSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;
    clearFieldErrors();

    let hasError = false;
    if (!fullName.trim()) {
      setFieldError("fullName", "Vui lòng nhập họ tên.");
      hasError = true;
    }
    if (!phone.trim()) {
      setFieldError("phone", "Vui lòng nhập số điện thoại.");
      hasError = true;
    }
    if (!email.trim()) {
      setFieldError("email", "Vui lòng nhập email.");
      hasError = true;
    } else if (!EMAIL_RE.test(email)) {
      setFieldError("email", "Email không hợp lệ. Vui lòng kiểm tra lại.");
      hasError = true;
    }
    if (!programId) {
      setFieldError("programId", "Vui lòng chọn chương trình quan tâm.");
      hasError = true;
    }
    if (hasError) return;

    setIsSubmitting(true);
    try {
      await registrationRequestService.submit({
        fullName,
        email,
        phone,
        role: enrollRole,
        programId: programId ? Number(programId) : undefined,
        preferredTeacherId: enrollRole === "STUDENT" && preferredTeacherId ? Number(preferredTeacherId) : undefined,
      });
      setSubmittedEmail(email);
      setFullName("");
      setPhone("");
      setEmail("");
      setProgramId("");
      setPreferredTeacherId("");
    } catch {
      // The API interceptor announces server errors; retain the entered values.
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="landing-page" data-theme={theme}>
      <LandingHeader showTeachers={teachers.length > 0} showTestimonials={testimonials.length > 0} />

      <main>
        <section className="hero">
          <div className="wrap hero-grid">
            <div>
              <p className="eyebrow">Trung tâm Anh ngữ HNEdu</p>
              <h1>Học tiếng Anh vui như giờ ra chơi, tiến bộ rõ từng tuần</h1>
              <p className="lead">
                Từ bé học Cambridge Starters đến người đi làm luyện IELTS 7.0 — một lộ trình rõ ràng, giáo viên được duyệt kỹ, và
                bảng điểm Quiz bạn xem được mỗi ngày, không cần hỏi group Zalo.
              </p>
              <div className="hero-ctas">
                <a className="btn btn-primary" href="#enroll">
                  Đăng ký học thử miễn phí
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M5 12H19M19 12L13 6M19 12L13 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </a>
                <a className="btn btn-ghost" href="#courses">
                  Xem lộ trình lớp học
                </a>
              </div>
            </div>

            <div className="hero-stage" aria-hidden="true">
              <div className="badge-card clay clay--a b1 float">
                <span className="level">Movers</span>
                <span className="label">YLE · 7–9 tuổi</span>
              </div>
              <div className="badge-card clay clay--d b2 float delay1">
                <span className="level">IELTS 6.5</span>
                <span className="label">Luyện thi chứng chỉ</span>
              </div>
              <div className="badge-card clay clay--b b3 float delay2">
                <span className="level">TOEIC 650+</span>
                <span className="label">Người đi làm</span>
              </div>
              <div className="badge-card clay clay--c b4 float delay3">
                <span className="level">Flyers</span>
                <span className="label">YLE · 10–12 tuổi</span>
              </div>
              <div className="streak-card clay float delay1">
                <svg viewBox="0 0 24 24" fill="none">
                  <path d="M12 2C12 2 6 8 6 13a6 6 0 0012 0c0-2-1-3.5-2-5 0 2-1 3-2 3-1.5 0-2-1.5-1-3.5C13.5 5 12.5 3 12 2Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                </svg>
                <span>
                  <span className="num">12</span>
                  <span className="txt">buổi học liên tiếp không nghỉ</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        {stats && (
          <section className="stats">
            <div className="wrap stats-row">
              <div className="stat clay clay--a">
                <div className="num">{stats.openClassCount}</div>
                <div className="desc">lớp đang mở</div>
              </div>
              <div className="stat clay clay--c">
                <div className="num">{stats.autoGradedQuizCount.toLocaleString("vi-VN")}+</div>
                <div className="desc">lượt làm Quiz được chấm tự động</div>
              </div>
              <div className="stat clay clay--d">
                <div className="num">{stats.trackedStudentCount}</div>
                <div className="desc">học viên đang theo học tại trung tâm</div>
              </div>
            </div>
          </section>
        )}

        {!coursesResult && <div className="wrap"><Skeleton shape="cards" /></div>}
        {courses.length > 0 && (
          <section id="courses">
            <div className="wrap">
              <div className="section-head">
                <p className="eyebrow">Khoá học</p>
                <h2>Các chương trình đang đào tạo</h2>
                <p>Khoá học được tổ chức theo từng chương trình đào tạo tại trung tâm.</p>
              </div>

              {Array.from(new Map(courses.map((c) => [c.programId, c.programName]))).map(
                ([programId, programName]) => {
                  const programCourses = courses.filter((c) => c.programId === programId);
                  const programDesc = programs.find((p) => p.id === programId)?.description;
                  const tone = courseTone(programId);
                  return (
                    <div className="track" key={programId}>
                      <div className="track-title">
                        <span className="dot" style={{ background: `var(--tone-${tone}-border)` }} />
                        <h3>{programName}</h3>
                      </div>
                      {programDesc && <p className="track-desc">{programDesc}</p>}
                      <div className="card-grid">
                        {programCourses.map((c) => (
                          <Link className={`course-card clay clay--${tone}`} key={c.id} to={`/khoa-hoc/${c.id}`}>
                            <h4>{c.name}</h4>
                            {c.description && <p className="meta">{c.description}</p>}
                            <span className="chip">{c.activeClassCount ?? 0} lớp đang hoạt động</span>
                            {c.upcomingClassCount > 0 && (
                              <span className="chip">{c.upcomingClassCount} lớp sắp khai giảng</span>
                            )}
                          </Link>
                        ))}
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </section>
        )}

        {!teachersResult && <div className="wrap"><Skeleton shape="cards" /></div>}
        {teachers.length > 0 && (
          <section
            id="teachers"
          >
            <div className="wrap">
              <div className="section-head teacher-heading">
                <h2 id="teacher-heading">Đội ngũ giáo viên HNEdu</h2>
                <p>Làm quen với các giáo viên đang giảng dạy tại HNEdu.</p>
              </div>

              <TeacherCarousel teachers={teachers} />
            </div>
          </section>
        )}

        {!testimonialsResult && <div className="wrap"><Skeleton shape="cards" /></div>}
        <Testimonials items={testimonials} />

        <section id="enroll">
          <div className="wrap">
            <div className="enroll clay" style={{ background: "var(--accent)" }}>
              <div>
                <p className="eyebrow" style={{ color: "var(--accent-ink)", opacity: 0.75 }}>
                  Học thử miễn phí
                </p>
                <h2>Giữ chỗ 1 buổi học thử — không cần thẻ, không ràng buộc</h2>
                <p>
                  Admin sẽ xét duyệt và liên hệ trong 24 giờ để xếp lớp đúng trình độ, dù bạn là phụ huynh tìm lớp cho con
                  hay giáo viên muốn tham gia giảng dạy.
                </p>
              </div>
              <form className="form" onSubmit={handleEnrollSubmit} noValidate>
                <FormErrors errors={fieldErrors} fieldId={fieldId} revision={revision} />
                <div className="enroll-field">
                  <label htmlFor="enroll-role">Vai trò đăng ký</label>
                  <SearchableSelect id="enroll-role" value={enrollRole} disabled={isSubmitting}
                    onChange={v => {
                      setEnrollRole(v as RegistrationRole);
                      setPreferredTeacherId("");
                    }} allowClear={false}
                    options={[{ value: "STUDENT", label: "Học sinh / Phụ huynh" }, { value: "TEACHER", label: "Giáo viên" }]} />
                </div>
                <div className="enroll-field">
                  <label htmlFor="enroll-full-name">Họ tên</label>
                  <input {...fieldProps("fullName", "enroll-full-name")} type="text" autoComplete="name" required
                    disabled={isSubmitting} value={fullName}
                    onChange={e => { setFullName(e.target.value); clearFieldError("fullName"); }} />
                  {fieldErrors.fullName && <p id={errorId("fullName")} className="field-error">{fieldErrors.fullName}</p>}
                </div>
                <div className="enroll-field">
                  <label htmlFor="enroll-phone">Số điện thoại</label>
                  <input {...fieldProps("phone", "enroll-phone")} type="tel" autoComplete="tel" required
                    disabled={isSubmitting} value={phone}
                    onChange={e => { setPhone(e.target.value); clearFieldError("phone"); }} />
                  {fieldErrors.phone && <p id={errorId("phone")} className="field-error">{fieldErrors.phone}</p>}
                </div>
                <div className="enroll-field">
                  <label htmlFor="enroll-email">Email</label>
                  <input {...fieldProps("email", "enroll-email")} type="email" autoComplete="email" required
                    disabled={isSubmitting} value={email}
                    onChange={e => { setEmail(e.target.value); clearFieldError("email"); }} />
                  {fieldErrors.email && <p id={errorId("email")} className="field-error">{fieldErrors.email}</p>}
                </div>
                <div className="enroll-field">
                  <label htmlFor="enroll-program">Chương trình quan tâm</label>
                  <SearchableSelect {...fieldProps("programId", "enroll-program")} invalid={Boolean(fieldErrors.programId)}
                    value={programId} disabled={isSubmitting} placeholder="Bạn quan tâm chương trình nào?"
                    onChange={value => { setProgramId(value); clearFieldError("programId"); }}
                    options={programs.map(p => ({ value: String(p.id), label: p.name }))} />
                  {fieldErrors.programId && <p id={errorId("programId")} className="field-error">{fieldErrors.programId}</p>}
                </div>
                {enrollRole === "STUDENT" && (
                  <div className="enroll-field">
                    <label htmlFor="enroll-teacher">Giáo viên mong muốn</label>
                    <SearchableSelect id="enroll-teacher" value={preferredTeacherId}
                      disabled={isSubmitting || teachers.length === 0}
                      placeholder="Chưa có lựa chọn"
                      onChange={setPreferredTeacherId}
                      options={teachers.map(teacher => ({ value: String(teacher.id), label: teacher.fullName }))} />
                  </div>
                )}
                <button className="btn btn-primary" type="submit" aria-disabled={isSubmitting} aria-busy={isSubmitting}>
                  {isSubmitting ? "Đang gửi..." : enrollRole === "TEACHER" ? "Đăng ký giảng dạy" : "Giữ chỗ học thử ngay"}
                </button>
                <p className="form-note" style={{ color: "var(--accent-ink)" }}>
                  Không thu phí giữ chỗ. Huỷ lịch bất cứ lúc nào.
                </p>
              </form>
            </div>
          </div>
        </section>
      </main>
      {submittedEmail && (
        <Modal title="Đã gửi yêu cầu!" onClose={() => setSubmittedEmail(null)} className="registration-success-dialog">
          <p>Admin sẽ xét duyệt và gửi thông tin đăng nhập qua email <strong>{submittedEmail}</strong>.</p>
          <button autoFocus ref={button => { button?.setAttribute("autofocus", ""); }} type="button"
            className="btn btn-primary" onClick={() => setSubmittedEmail(null)}>Đã hiểu</button>
        </Modal>
      )}
      <footer>
        <div className="wrap foot-row">
          <span>© HNEdu — Trung tâm Anh ngữ nội bộ, không phải marketplace mở.</span>
          <span>
            <a href="#enroll">Đăng ký</a> · <Link to="/login">Đăng nhập</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
