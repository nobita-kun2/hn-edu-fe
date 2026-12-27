import { isAxiosError } from "axios";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Skeleton } from "../../components/motion/SkeletonHandoff";
import { UserAvatar } from "../../components/common/UserAvatar";
import { useTheme } from "../../hooks/useTheme";
import { publicCourseService } from "../../services/publicCourseService";
import type { PublicCourseDetail } from "../../types/course.types";
import { formatDate, formatTime, toIsoDate } from "../../utils/format";
import { courseTone } from "./courseTone";
import { LandingHeader } from "./LandingHeader";
import "./LandingPage.css";

const CLASS_GROUPS = [
  { status: "ACTIVE", label: "Đang hoạt động" },
  { status: "UPCOMING", label: "Chuẩn bị khai giảng" },
] as const;
const LESSONS_PER_GROUP = 4;

export function CourseDetailPage() {
  const { courseId } = useParams();
  return <CourseDetail key={courseId} courseId={Number(courseId)} />;
}

function CourseDetail({ courseId }: { courseId: number }) {
  const validId = Number.isSafeInteger(courseId) && courseId > 0;
  const { theme } = useTheme();
  const [detail, setDetail] = useState<PublicCourseDetail>();
  const [error, setError] = useState<string>();
  const sessions = Object.entries(detail?.course.sessionContents ?? {})
    .sort(([left], [right]) => Number(left) - Number(right));
  const sessionGroups = Array.from({ length: Math.ceil(sessions.length / LESSONS_PER_GROUP) }, (_, index) =>
    sessions.slice(index * LESSONS_PER_GROUP, (index + 1) * LESSONS_PER_GROUP));
  const courseCardTone = detail ? `clay--${courseTone(detail.course.programId)}` : "";

  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);
    if (!validId) return;
    const controller = new AbortController();
    void publicCourseService.getCourseDetail(courseId, controller.signal).then(setDetail).catch((err) => {
      if (controller.signal.aborted) return;
      setError(isAxiosError(err) && err.response?.status === 404
        ? "Không tìm thấy khóa học."
        : "Chưa tải được khóa học. Vui lòng thử lại.");
    });
    return () => controller.abort();
  }, [courseId, validId]);

  useEffect(() => {
    if (detail && window.location.hash === "#course-classes-heading") {
      const frame = requestAnimationFrame(() => {
        document.getElementById("course-classes-heading")?.scrollIntoView({ block: "start" });
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [detail]);

  return (
    <div className="landing-page" data-theme={theme}>
      <LandingHeader />
      <main className="wrap course-detail">
        <Link className="btn course-back" to="/#courses">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M19 12H5m7 7-7-7 7-7" stroke="currentColor" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Quay về danh sách khóa học
        </Link>
        {!validId || error ? (
          <p role="alert">{error ?? "Không tìm thấy khóa học."}</p>
        ) : detail ? (
          <>
            <div className={`course-overview clay ${courseCardTone}`}>
              <p className="eyebrow">{detail.course.programName}</p>
              <h1>{detail.course.name}</h1>
              <dl className="course-facts">
                <div><dt>Số buổi học</dt><dd>{detail.course.totalSessions ?? "Chưa cập nhật"}</dd></div>
                <div><dt>Hình thức thi</dt><dd>{detail.course.examFormat || "Chưa cập nhật"}</dd></div>
              </dl>
              {detail.classes.length > 0 && <a className="course-classes-jump" href="#course-classes-heading">Xem lớp và lịch học ↓</a>}
            </div>
            <div className="course-detail-layout">
              <section className="course-content-panel" aria-labelledby="course-content-heading">
                <div>
                  <h2 id="course-content-heading">Nội dung khóa học</h2>
                  <p className="course-content">{detail.course.content || detail.course.description || "Chưa cập nhật."}</p>
                </div>
                {sessionGroups.length > 0 && (
                  <div className="course-curriculum">
                    <h3>Lộ trình từng buổi</h3>
                    {sessionGroups.map((group) => {
                      const first = group[0][0];
                      const last = group[group.length - 1][0];
                      return (
                        <details className="course-lesson-group" name={`course-lessons-${courseId}`} key={first}>
                          <summary>{first === last ? `Buổi ${first}` : `Buổi ${first}–${last}`}</summary>
                          <ol>
                            {group.map(([number, content]) => (
                              <li key={number}>
                                <strong>Buổi {number}</strong>
                                <p>{content}</p>
                              </li>
                            ))}
                          </ol>
                        </details>
                      );
                    })}
                  </div>
                )}
              </section>
              <section className="course-classes-panel" aria-labelledby="course-classes-heading">
                <h2 id="course-classes-heading" tabIndex={-1}>Lớp và lịch học</h2>
                {detail.classes.length === 0 && <p>Khóa học chưa có lớp công khai.</p>}
                <div className="course-class-groups">
                  {CLASS_GROUPS.map(({ status, label }) => {
                    const classes = detail.classes.filter((item) => item.status === status);
                    if (classes.length === 0) return null;
                    return (
                      <div className="course-class-group" key={status}>
                        <h3>{label} ({classes.length})</h3>
                        <ul className="course-class-grid">
                          {classes.map((item) => (
                            <li className="course-class-card" key={item.id}>
                              <h4>{item.name}</h4>
                              {status === "UPCOMING" && item.openingDate && (
                                <p>Ngày khai giảng <time dateTime={toIsoDate(formatDate(item.openingDate))}>{formatDate(item.openingDate)}</time></p>
                              )}
                              <div className="course-class-teacher">
                                {item.teacherName && <UserAvatar fullName={item.teacherName} avatarUrl={item.teacherAvatarUrl} size={32} />}
                                <p><small>Giáo viên</small> {item.teacherName || "Chưa công bố"}</p>
                              </div>
                              <p className="course-class-enrollment">
                                Đã đăng ký <strong>{item.currentStudents} / {item.maxStudents}</strong> học viên
                              </p>
                              {item.schedule?.length ? (
                                <details className="course-class-schedule" name={`course-schedules-${courseId}`}>
                                  <summary>Thời khóa biểu ({item.schedule.length} buổi)</summary>
                                  <ol>
                                    {item.schedule.map(({ id, sessionDate, startTime, endTime }, index) => (
                                      <li key={id}>
                                        <strong>Buổi {index + 1}</strong>
                                        <time dateTime={toIsoDate(formatDate(sessionDate))}>{formatDate(sessionDate)}</time>
                                        <span>{formatTime(startTime)}–{formatTime(endTime)}</span>
                                      </li>
                                    ))}
                                  </ol>
                                </details>
                              ) : <p className="course-class-no-schedule">Chưa công bố thời khóa biểu.</p>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </>
        ) : <Skeleton label="Đang tải khóa học…" shape="cards" />}
      </main>
    </div>
  );
}
