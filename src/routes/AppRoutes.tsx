import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { MainLayout } from "../components/layout/MainLayout";
import { ProtectedRoute } from "../components/common/ProtectedRoute";
import { LoadingIndicator } from "../components/common/LoadingIndicator";
import { ROLES } from "../utils/constants";

import { CourseDetailPage } from "../pages/public/CourseDetailPage";
import { LandingPage } from "../pages/public/LandingPage";
import { PasswordRecoveryPage } from "../pages/auth/PasswordRecoveryPage";

const LoginPage = lazy(() => import("../pages/auth/LoginPage").then((m) => ({ default: m.LoginPage })));
const ProfilePage = lazy(() =>
  import("../pages/common/ProfilePage").then((m) => ({ default: m.ProfilePage })),
);

const AdminDashboardPage = lazy(() =>
  import("../pages/admin/AdminDashboardPage").then((m) => ({ default: m.AdminDashboardPage })),
);
const TutorManagementPage = lazy(() =>
  import("../pages/admin/TutorManagementPage").then((m) => ({ default: m.TutorManagementPage })),
);
const StudentManagementPage = lazy(() =>
  import("../pages/admin/StudentManagementPage").then((m) => ({ default: m.StudentManagementPage })),
);
const ProgramManagementPage = lazy(() =>
  import("../pages/admin/ProgramManagementPage").then((m) => ({ default: m.ProgramManagementPage })),
);
const CourseManagementPage = lazy(() =>
  import("../pages/admin/CourseManagementPage").then((m) => ({ default: m.CourseManagementPage })),
);
const ClassManagementPage = lazy(() =>
  import("../pages/admin/ClassManagementPage").then((m) => ({ default: m.ClassManagementPage })),
);
const AdminClassSchedulePage = lazy(() =>
  import("../pages/admin/AdminClassSchedulePage").then((m) => ({
    default: m.AdminClassSchedulePage,
  })),
);
const ScheduleManagementPage = lazy(() =>
  import("../pages/admin/ScheduleManagementPage").then((m) => ({
    default: m.ScheduleManagementPage,
  })),
);
const TuitionManagementPage = lazy(() =>
  import("../pages/admin/TuitionManagementPage").then((m) => ({ default: m.TuitionManagementPage })),
);
const RevenueReportPage = lazy(() =>
  import("../pages/admin/RevenueReportPage").then((m) => ({ default: m.RevenueReportPage })),
);
const TestimonialManagementPage = lazy(() =>
  import("../pages/admin/TestimonialManagementPage").then((m) => ({ default: m.TestimonialManagementPage })),
);
const CertificateManagementPage = lazy(() =>
  import("../pages/admin/CertificateManagementPage").then((m) => ({ default: m.CertificateManagementPage })),
);

const TutorDashboardPage = lazy(() =>
  import("../pages/tutor/TutorDashboardPage").then((m) => ({ default: m.TutorDashboardPage })),
);
const TutorClassesPage = lazy(() =>
  import("../pages/tutor/TutorClassesPage").then((m) => ({ default: m.TutorClassesPage })),
);
const TutorSessionDetailPage = lazy(() =>
  import("../pages/tutor/TutorSessionDetailPage").then((m) => ({ default: m.TutorSessionDetailPage })),
);
const TutorClassSchedulePage = lazy(() =>
  import("../pages/tutor/TutorClassSchedulePage").then((m) => ({
    default: m.TutorClassSchedulePage,
  })),
);
const QuizCreatePage = lazy(() =>
  import("../pages/tutor/QuizCreatePage").then((m) => ({ default: m.QuizCreatePage })),
);
const QuizResultsByClassPage = lazy(() =>
  import("../pages/tutor/QuizResultsByClassPage").then((m) => ({
    default: m.QuizResultsByClassPage,
  })),
);
const StudentDashboardPage = lazy(() =>
  import("../pages/student/StudentDashboardPage").then((m) => ({ default: m.StudentDashboardPage })),
);
const StudentClassesPage = lazy(() =>
  import("../pages/student/StudentClassesPage").then((m) => ({ default: m.StudentClassesPage })),
);
const StudentClassQuizzesPage = lazy(() =>
  import("../pages/student/StudentClassQuizzesPage").then((m) => ({
    default: m.StudentClassQuizzesPage,
  })),
);
const StudentClassMaterialsPage = lazy(() =>
  import("../pages/student/StudentClassMaterialsPage").then((m) => ({
    default: m.StudentClassMaterialsPage,
  })),
);
const QuizTakePage = lazy(() =>
  import("../pages/student/QuizTakePage").then((m) => ({ default: m.QuizTakePage })),
);
const QuizResultPage = lazy(() =>
  import("../pages/student/QuizResultPage").then((m) => ({ default: m.QuizResultPage })),
);
const ChatbotPage = lazy(() =>
  import("../pages/common/ChatbotPage").then((m) => ({ default: m.ChatbotPage })),
);
const StudentTuitionPage = lazy(() =>
  import("../pages/student/StudentTuitionPage").then((m) => ({ default: m.StudentTuitionPage })),
);
const StudentCertificatesPage = lazy(() =>
  import("../pages/student/StudentCertificatesPage").then((m) => ({ default: m.StudentCertificatesPage })),
);

function RouteFallback() {
  return (
    <div style={{ padding: 24, display: "flex", justifyContent: "center" }}>
      <LoadingIndicator />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/khoa-hoc/:courseId" element={<CourseDetailPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<PasswordRecoveryPage key="forgot" />} />
        <Route path="/reset-password" element={<PasswordRecoveryPage key="reset" />} />

        <Route element={<MainLayout />}>
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          {/* Admin */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/tutors"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <TutorManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/students"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <StudentManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/programs"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <ProgramManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/courses"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <CourseManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/classes"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <ClassManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/classes/:id"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <AdminClassSchedulePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/schedules"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <ScheduleManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/tuition"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <TuitionManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/testimonials"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <TestimonialManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <RevenueReportPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/certificates"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <CertificateManagementPage />
              </ProtectedRoute>
            }
          />

          {/* Tutor */}
          <Route
            path="/tutor"
            element={
              <ProtectedRoute allowedRoles={[ROLES.TEACHER]}>
                <TutorDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/tutor/classes"
            element={
              <ProtectedRoute allowedRoles={[ROLES.TEACHER]}>
                <TutorClassesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/tutor/classes/:id"
            element={
              <ProtectedRoute allowedRoles={[ROLES.TEACHER]}>
                <TutorClassSchedulePage />
              </ProtectedRoute>
            }
          />
          <Route path="/admin/sessions/:scheduleId" element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}><TutorSessionDetailPage /></ProtectedRoute>
          } />
          <Route path="/admin/quizzes/results" element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}><QuizResultsByClassPage /></ProtectedRoute>
          } />
          <Route path="/tutor/sessions/:scheduleId" element={
            <ProtectedRoute allowedRoles={[ROLES.TEACHER]}><TutorSessionDetailPage /></ProtectedRoute>
          } />
          <Route
            path="/tutor/quizzes/new"
            element={
              <ProtectedRoute allowedRoles={[ROLES.TEACHER]}>
                <QuizCreatePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/quizzes/new"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                <QuizCreatePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/tutor/quizzes/results"
            element={
              <ProtectedRoute allowedRoles={[ROLES.TEACHER]}>
                <QuizResultsByClassPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/tutor/chatbot"
            element={
              <ProtectedRoute allowedRoles={[ROLES.TEACHER]}>
                <ChatbotPage />
              </ProtectedRoute>
            }
          />

          {/* Student */}
          <Route
            path="/student"
            element={
              <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                <StudentDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route path="/student/quizzes/results" element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <QuizResultsByClassPage />
            </ProtectedRoute>
          } />
          <Route
            path="/student/classes"
            element={
              <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                <StudentClassesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/classes/:id/quizzes"
            element={
              <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                <StudentClassQuizzesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/classes/:id/materials"
            element={
              <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                <StudentClassMaterialsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/quizzes/:quizId"
            element={
              <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                <QuizTakePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/quizzes/:quizId/result"
            element={
              <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                <QuizResultPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/chatbot"
            element={
              <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                <ChatbotPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/tuition"
            element={
              <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                <StudentTuitionPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/certificates"
            element={
              <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                <StudentCertificatesPage />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
