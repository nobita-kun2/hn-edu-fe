import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

const titles: Record<string, string> = {
  "/khoa-hoc/:id": "Chi tiết khóa học",
  "/": "Trung tâm Anh ngữ", "/login": "Đăng nhập", "/profile": "Hồ sơ cá nhân",
  "/forgot-password": "Quên mật khẩu", "/reset-password": "Đặt lại mật khẩu",
  "/admin": "Dashboard quản trị", "/tutor": "Dashboard giáo viên", "/student": "Dashboard học viên",
  "/admin/tutors": "Quản lý giáo viên", "/admin/students": "Quản lý học viên",
  "/admin/programs": "Chương trình đào tạo", "/admin/courses": "Khóa học",
  "/admin/classes": "Quản lý lớp học", "/admin/classes/:id": "Lịch lớp học",
  "/admin/schedules": "Lịch dạy", "/admin/tuition": "Thu học phí", "/admin/reports": "Báo cáo thu học phí",
  "/admin/testimonials": "Lời chia sẻ trang chủ",
  "/admin/sessions/:id": "Chi tiết buổi học", "/admin/quizzes/results": "Tổng kết lớp",
  "/admin/certificates": "Chứng chỉ", "/admin/quizzes/new": "Soạn quiz",
  "/tutor/classes": "Lớp đang dạy", "/tutor/classes/:id": "Lịch lớp đang dạy",
  "/tutor/sessions/:id": "Chi tiết buổi học",
  "/tutor/quizzes/new": "Soạn quiz", "/tutor/quizzes/results": "Tổng kết lớp",
  "/student/quizzes/results": "Tổng kết lớp",
  "/tutor/chatbot": "Trợ giảng",
  "/student/classes": "Lớp học của tôi", "/student/classes/:id/quizzes": "Quiz của lớp",
  "/student/classes/:id/materials": "Học liệu", "/student/quizzes/:id": "Làm quiz",
  "/student/quizzes/:id/result": "Kết quả quiz", "/student/tuition": "Học phí của tôi",
  "/student/certificates": "Chứng chỉ của tôi", "/student/chatbot": "Trợ giảng",
};

export function RouteAccessibility() {
  const { pathname, hash } = useLocation();
  const previous = useRef(pathname);
  useEffect(() => {
    const moved = previous.current !== pathname;
    previous.current = pathname;
    document.title = `${titles[pathname.replace(/\/\d+(?=\/|$)/g, "/:id")] ?? "HNEdu"} | HNEdu`;
    const observer = new MutationObserver(ready);
    function ready() {
      if (document.querySelector(".loading-indicator")) return;
      const heading = document.querySelector<HTMLElement>("h1");
      if (!heading) return;
      heading.id = "page-heading";
      heading.tabIndex = -1;
      observer.disconnect();
      if (moved) heading.focus({ preventScroll: true });
    }
    observer.observe(document.getElementById("root")!, { childList: true, subtree: true });
    ready();
    return () => observer.disconnect();
  }, [pathname]);

  useEffect(() => {
    if (hash !== "#upcoming-schedule" && hash !== "#pending-quizzes") return;
    const observer = new MutationObserver(focusSection);
    function focusSection() {
      const section = document.getElementById(hash.slice(1));
      if (!section) return;
      observer.disconnect();
      section.focus({ preventScroll: true });
      section.scrollIntoView({ block: "start" });
    }
    observer.observe(document.getElementById("root")!, { childList: true, subtree: true });
    focusSection();
    return () => observer.disconnect();
  }, [pathname, hash]);
  return <a className="skip-link" href="#page-heading">Bỏ qua điều hướng, đến nội dung</a>;
}
