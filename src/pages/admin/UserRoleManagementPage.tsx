import { SkeletonHandoff } from "../../components/motion/SkeletonHandoff";
import { AnimatedToggle } from "../../components/motion/Controls";
import { TablePagination } from "../../components/common/TablePagination";
import { useListPage } from "../../hooks/useListPage";
import { AdminListFilters } from "./AdminListFilters";
import { homepageFilterOptions } from "./homepageFilterOptions";
import { SearchableSelect } from "../../components/common/SearchableSelect";
import { DataTable } from "../../components/common/DataTable";
import { Modal } from "../../components/common/Modal";
import { isAxiosError } from "axios";
import { useEffect, useState } from "react";
import { UserAvatar } from "../../components/common/UserAvatar";
import { useToast } from "../../hooks/useToast";
import { useConfirm } from "../../hooks/useConfirm";
import { adminUserService, type TeacherHomepageSettings } from "../../services/adminUserService";
import { registrationRequestService } from "../../services/registrationRequestService";
import type { AdminUserResponse, UserStatus } from "../../types/user.types";
import type { RegistrationRequest, RegistrationRole } from "../../types/registration.types";
import { formatDateTime } from "../../utils/format";

const PAGE_TITLE: Record<RegistrationRole, string> = {
  TEACHER: "Quản lý Giáo viên",
  STUDENT: "Quản lý Học viên",
};

const PERSON_LABEL: Record<RegistrationRole, string> = {
  TEACHER: "giáo viên",
  STUDENT: "học viên",
};

const STATUS_LABEL: Record<UserStatus, string> = {
  PENDING: "Chờ duyệt",
  ACTIVE: "Đang hoạt động",
  LOCKED: "Đã khoá",
  REJECTED: "Bị từ chối",
};

const STATUS_CLASS: Record<UserStatus, string> = {
  PENDING: "status-badge--warning",
  ACTIVE: "status-badge--success",
  LOCKED: "status-badge--danger",
  REJECTED: "status-badge--danger",
};

interface Props {
  role: RegistrationRole;
}

const emptyFilters = { query: "", status: "", homepage: "" };

export function UserRoleManagementPage({ role }: Props) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [filters, setFilters] = useState(emptyFilters);
  const [pendingQuery, setPendingQuery] = useState("");
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);
  const [homepageSettings, setHomepageSettings] = useState<TeacherHomepageSettings[] | null>(null);
  const [homepageDraft, setHomepageDraft] = useState<TeacherHomepageSettings | null>(null);
  const [savingHomepage, setSavingHomepage] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [studentDraft, setStudentDraft] = useState<AdminUserResponse | null>(null);
  const [savingStudent, setSavingStudent] = useState(false);

  const personLabel = PERSON_LABEL[role];

  useEffect(() => {
    if (role !== "TEACHER") return;
    let active = true;
    void adminUserService.getTeacherHomepageSettings().then((settings) => {
      if (active) setHomepageSettings(settings);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [role]);

  function homepageSetting(userId: number): TeacherHomepageSettings {
    return homepageSettings?.find((item) => item.userId === userId)
      ?? { userId, visibleOnHomepage: true, displayOrder: 100, introductionVideoUrl: null, description: null };
  }

  async function saveStudent() {
    if (!studentDraft || savingStudent) return;
    setSavingStudent(true);
    try {
      await adminUserService.updateStudent(studentDraft.id, {
        fullName: studentDraft.fullName.trim(),
        phone: studentDraft.phone?.trim() ?? "",
        description: studentDraft.description?.trim() ?? "",
      });
      accountPage.refresh();
      setStudentDraft(null);
      showToast("Đã cập nhật hồ sơ học viên.");
    } catch (error) {
      showToast(isAxiosError(error) && error.response?.data?.message || "Không lưu được hồ sơ học viên.", "error");
    } finally {
      setSavingStudent(false);
    }
  }

  async function saveHomepage() {
    if (!homepageDraft || savingHomepage) return;
    setSavingHomepage(true);
    try {
      const saved = await adminUserService.updateTeacherHomepageSettings(homepageDraft);
      setHomepageSettings((current) => [...(current ?? []).filter((item) => item.userId !== saved.userId), saved]);
      accountPage.refresh();
      setHomepageDraft(null);
      showToast("Đã lưu cấu hình hiển thị trang chủ.");
    } catch (error) {
      if (isAxiosError(error) && error.response?.data?.code === "1068") setVideoError(true);
      else showToast("Không lưu được cấu hình trang chủ.", "error");
    } finally {
      setSavingHomepage(false);
    }
  }

  async function handleApprove(id: number) {
    setPendingActionId(id);
    try {
      await registrationRequestService.approve(id);
      accountPage.refresh();
      requestPage.refresh();
      showToast(`Đã duyệt ${personLabel}. Mật khẩu đã được gửi qua email.`);
    } finally {
      setPendingActionId(null);
    }
  }

  async function handleReject(id: number) {
    const ok = await confirm({
      message: `Từ chối yêu cầu đăng ký ${personLabel} này?`,
      confirmText: "Từ chối",
      danger: true,
    });
    if (!ok) return;
    setPendingActionId(id);
    try {
      await registrationRequestService.reject(id);
      accountPage.refresh();
      requestPage.refresh();
      showToast(`Đã từ chối yêu cầu đăng ký.`);
    } finally {
      setPendingActionId(null);
    }
  }

  async function handleLock(id: number) {
    const ok = await confirm({
      message: `Khoá tài khoản ${personLabel} này? Họ sẽ không thể đăng nhập cho tới khi được mở khoá lại.`,
      confirmText: "Khoá",
      danger: true,
    });
    if (!ok) return;
    setPendingActionId(id);
    try {
      await adminUserService.lock(id);
      accountPage.refresh();
      requestPage.refresh();
      showToast("Đã khoá tài khoản.");
    } finally {
      setPendingActionId(null);
    }
  }

  async function handleUnlock(id: number) {
    setPendingActionId(id);
    try {
      await adminUserService.unlock(id);
      accountPage.refresh();
      requestPage.refresh();
      showToast("Đã mở khoá tài khoản.");
    } finally {
      setPendingActionId(null);
    }
  }

  const accountPage = useListPage<AdminUserResponse>("/admin/users/get-list-user", {
    role,
    query: filters.query.trim(),
    status: filters.status,
    visibleOnHomepage: role === "TEACHER" && filters.homepage ? String(filters.homepage === "visible") : "",
  });
  const requestPage = useListPage<RegistrationRequest>("/admin/registration-requests/get-list-pending-registration-request", {
    role,
    query: pendingQuery.trim(),
  });

  return (
    <div className="admin-page">
      <h1>{PAGE_TITLE[role]}</h1>

      <section className="admin-card">
        <h2>
          {role === "TEACHER" ? "Giáo viên" : "Học viên"} chờ duyệt ({requestPage.total})
        </h2>
        <AdminListFilters label="Tìm yêu cầu theo họ tên, email hoặc số điện thoại"
          query={pendingQuery} onQueryChange={setPendingQuery} onReset={() => setPendingQuery("")}
          count={requestPage.total} />
        <SkeletonHandoff loading={requestPage.loading} refreshing={requestPage.refreshing}>
          {requestPage.error ? (
            <button type="button" className="admin-btn admin-btn--neutral" onClick={requestPage.refresh}>Tải lại danh sách</button>
          ) : requestPage.total === 0 ? (
            <p className="admin-hint">Không có yêu cầu chờ duyệt phù hợp.</p>
          ) : (
            <div className="admin-table-wrap">
              <DataTable className="admin-table" caption={<>{role === "TEACHER" ? "Giáo viên" : "Học viên"}chờ duyệt ({requestPage.total})</>}>
                <thead>
                  <tr>
                    <th scope="col">Họ và tên</th>
                    <th scope="col">Email</th>
                    <th scope="col">Số điện thoại</th>
                  <th scope="col">Chương trình quan tâm</th>
                  {role === "STUDENT" && <th scope="col">Giáo viên mong muốn</th>}
                    <th scope="col">Ngày gửi yêu cầu</th>
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {requestPage.items.map((req) => (
                    <tr key={req.id}>
                      <td className="admin-table-cell--key">{req.fullName}</td>
                      <td className="admin-table-cell--key admin-table-cell--wrap">{req.email}</td>
                      <td className="admin-table-cell--key">{req.phone || "—"}</td>
                      <td className="admin-table-cell--key">{req.programName || "—"}</td>
                      {role === "STUDENT" && <td className="admin-table-cell--key admin-table-cell--wrap">{req.preferredTeacherName || "—"}</td>}
                      <td>{formatDateTime(req.requestedAt)}</td>
                      <td>
                        <div className="admin-actions">
                          <button
                            type="button"
                            className="admin-btn admin-btn--success"
                            disabled={pendingActionId === req.id}
                            onClick={() => handleApprove(req.id)}
                          >
                            Duyệt
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn--danger"
                            disabled={pendingActionId === req.id}
                            onClick={() => handleReject(req.id)}
                          >
                            Từ chối
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
          )}
        </SkeletonHandoff>
        <TablePagination label="Phân trang yêu cầu chờ duyệt" {...requestPage} />
      </section>

      <section className="admin-card">
        <h2>Danh sách {personLabel} ({accountPage.total})</h2>
        <AdminListFilters label={role === "STUDENT" ? "Tìm theo họ tên, email/tên đăng nhập hoặc số điện thoại" : "Tìm theo họ tên hoặc email/tên đăng nhập"} query={filters.query}
          onQueryChange={(query) => setFilters({ ...filters, query })}
          onReset={() => setFilters(emptyFilters)} count={accountPage.total}>
          <div className="admin-field">
            <label htmlFor="user-status">Trạng thái tài khoản</label>
            <SearchableSelect id="user-status" aria-label="Trạng thái tài khoản" placeholder="Tất cả"
              value={filters.status} options={Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }))}
              onChange={(status) => setFilters({ ...filters, status })} />
          </div>
          {role === "TEACHER" && (
          <div className="admin-field">
            <label htmlFor="teacher-homepage">Hiển thị trên trang chủ</label>
            <SearchableSelect id="teacher-homepage" aria-label="Hiển thị trên trang chủ" placeholder="Tất cả"
              value={filters.homepage} options={homepageFilterOptions}
              onChange={(homepage) => setFilters({ ...filters, homepage })} />
          </div>
          )}
        </AdminListFilters>
        <SkeletonHandoff loading={accountPage.loading} refreshing={accountPage.refreshing}>
          {accountPage.error ? (
            <button type="button" className="admin-btn admin-btn--neutral" onClick={accountPage.refresh}>Tải lại danh sách</button>
          ) : accountPage.total === 0 ? (
            <p className="admin-hint">Không có kết quả phù hợp.</p>
          ) : (
            <div className="admin-table-wrap">
              <DataTable className="admin-table" caption={<>Danh sách {personLabel}({accountPage.total})</>}>
                <thead>
                  <tr>
                    <th scope="col">Ảnh</th>
                    <th scope="col">Họ và tên</th>
                    <th scope="col">Email</th>
                    {role === "STUDENT" && <th scope="col">Số điện thoại</th>}
                    <th scope="col">Mô tả</th>
                    {role === "STUDENT" && <th scope="col">Giáo viên mong muốn</th>}
                    <th scope="col">Trạng thái</th>
                    {role === "TEACHER" && <th scope="col">Trang chủ</th>}
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {accountPage.items.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <UserAvatar avatarUrl={u.avatarUrl} fullName={u.fullName} size={32} />
                      </td>
                      <td className="admin-table-cell--key admin-table-cell--wrap">{u.fullName}</td>
                      <td className="admin-table-cell--key admin-table-cell--wrap">{u.username}</td>
                      {role === "STUDENT" && <td className="admin-table-cell--key">{u.phone || "—"}</td>}
                      <td>
                        {u.description
                          ? <span className="teacher-description-preview" title={u.description}>{u.description}</span>
                          : "—"}
                      </td>
                      {role === "STUDENT" && <td className="admin-table-cell--key admin-table-cell--wrap">{u.preferredTeacherName || "—"}</td>}
                      <td>
                        <span className={`status-badge ${STATUS_CLASS[u.status]}`}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                          </svg>
                          {STATUS_LABEL[u.status]}
                        </span>
                      </td>
                      {role === "TEACHER" && (
                        <td>{homepageSettings === null ? "—"
                          : u.status !== "ACTIVE" || !homepageSetting(u.id).visibleOnHomepage
                            ? "Đang ẩn"
                            : `Hiển thị · ${homepageSetting(u.id).displayOrder}`}</td>
                      )}
                      <td>
                        <div className="admin-actions">
                          {role === "STUDENT" && (
                            <button type="button" className="admin-btn admin-btn--neutral"
                              aria-label={`Sửa hồ sơ ${u.fullName}`} disabled={pendingActionId === u.id}
                              onClick={() => setStudentDraft(u)}>Sửa</button>
                          )}
                          {u.status === "LOCKED" ? (
                            <button
                              type="button"
                              className="admin-btn admin-btn--success"
                              disabled={pendingActionId === u.id}
                              onClick={() => handleUnlock(u.id)}
                            >
                              Mở khoá
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="admin-btn admin-btn--danger"
                              disabled={pendingActionId === u.id}
                              onClick={() => handleLock(u.id)}
                            >
                              Khoá
                            </button>
                          )}
                          {role === "TEACHER" && (
                            <button type="button" className="admin-btn admin-btn--neutral teacher-homepage-action"
                              aria-label={`Cấu hình trang chủ cho ${u.fullName}`}
                              disabled={homepageSettings === null} onClick={() => {
                                setVideoError(false);
                                setHomepageDraft(homepageSetting(u.id));
                              }}>
                              Trang chủ
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
          )}
        </SkeletonHandoff>
        <TablePagination label="Phân trang tài khoản" {...accountPage} />
      </section>
      {role === "STUDENT" && studentDraft && (
        <Modal title={`Sửa hồ sơ học viên · ${studentDraft.username}`} className="student-profile-editor"
          dismissible={!savingStudent} onClose={() => setStudentDraft(null)}>
          <form className="admin-form" onSubmit={(event) => { event.preventDefault(); void saveStudent(); }}>
            <div className="admin-field">
              <label htmlFor="student-name">Họ và tên</label>
              <input id="student-name" required maxLength={255} pattern={".*\\S.*"} value={studentDraft.fullName}
                onChange={(event) => setStudentDraft({ ...studentDraft, fullName: event.target.value })} />
            </div>
            <div className="admin-field">
              <label htmlFor="student-phone">Số điện thoại</label>
              <input id="student-phone" type="tel" maxLength={12} pattern="0[0-9]{9}|[+]84[0-9]{9}"
                aria-describedby="student-phone-help" value={studentDraft.phone ?? ""}
                onChange={(event) => setStudentDraft({ ...studentDraft, phone: event.target.value })} />
              <small className="admin-hint" id="student-phone-help">Nhập 10 chữ số bắt đầu bằng 0 hoặc 9 chữ số sau +84.</small>
            </div>
            <div className="admin-field">
              <label htmlFor="student-description">Mô tả</label>
              <textarea id="student-description" rows={3} maxLength={1000} value={studentDraft.description ?? ""}
                onChange={(event) => setStudentDraft({ ...studentDraft, description: event.target.value })} />
            </div>
            <div className="admin-form-actions">
              <button type="submit" className="admin-btn admin-btn--primary" disabled={savingStudent}>
                {savingStudent ? "Đang lưu…" : "Lưu"}
              </button>
              <button type="button" className="admin-btn admin-btn--neutral" disabled={savingStudent}
                onClick={() => setStudentDraft(null)}>Huỷ</button>
            </div>
          </form>
        </Modal>
      )}
      {role === "TEACHER" && homepageDraft && (
        <Modal title={`Trang chủ · ${accountPage.items.find((user) => user.id === homepageDraft.userId)?.fullName ?? "Giáo viên"}`}
          onClose={() => setHomepageDraft(null)} dismissible={!savingHomepage}>
          <form onSubmit={(event) => { event.preventDefault(); void saveHomepage(); }}>
            <fieldset disabled={savingHomepage} style={{ border: 0, padding: 0, margin: 0 }}>
              <p>
                <label htmlFor="teacher-homepage-visible"><AnimatedToggle id="teacher-homepage-visible" type="checkbox" checked={homepageDraft.visibleOnHomepage}
                  onChange={(event) => setHomepageDraft({ ...homepageDraft, visibleOnHomepage: event.target.checked })} />
                  {" "}Hiển thị trên trang chủ
                </label>
              </p>
              <label className="admin-field" htmlFor="teacher-homepage-order">Thứ tự hiển thị
                <input id="teacher-homepage-order" type="number" required min={0} max={9999}
                  value={Number.isNaN(homepageDraft.displayOrder) ? "" : homepageDraft.displayOrder}
                  onChange={(event) => setHomepageDraft({ ...homepageDraft, displayOrder: event.target.valueAsNumber })}
                  aria-describedby="teacher-homepage-order-help" />
              </label>
              <p className="admin-hint" id="teacher-homepage-order-help">
                Số nhỏ hơn hiển thị trước. Chỉ tài khoản đang hoạt động được công khai.
              </p>
              <label className="admin-field" htmlFor="teacher-homepage-description">Giới thiệu giáo viên
                <textarea id="teacher-homepage-description" rows={4} maxLength={1000}
                  value={homepageDraft.description ?? ""}
                  aria-describedby="teacher-homepage-description-help"
                  onChange={(event) => setHomepageDraft({ ...homepageDraft, description: event.target.value })} />
              </label>
              <p className="admin-hint" id="teacher-homepage-description-help">Tối đa 1.000 ký tự. Để trống rồi lưu để gỡ phần giới thiệu.</p>
              <label className="admin-field" htmlFor="teacher-homepage-video">Link YouTube giới thiệu
                <input id="teacher-homepage-video" type="url" maxLength={2048}
                  value={homepageDraft.introductionVideoUrl ?? ""}
                  placeholder="https://www.youtube.com/watch?v=…"
                  aria-invalid={videoError}
                  aria-describedby={videoError ? "teacher-homepage-video-help teacher-homepage-video-error" : "teacher-homepage-video-help"}
                  onChange={(event) => {
                    setVideoError(false);
                    setHomepageDraft({ ...homepageDraft, introductionVideoUrl: event.target.value });
                  }} />
              </label>
              <p className="admin-hint" id="teacher-homepage-video-help">Để trống rồi lưu để gỡ video khỏi hồ sơ công khai.</p>
              {videoError && <p className="form-error" id="teacher-homepage-video-error" role="alert">Nhập link HTTPS đến một video YouTube hợp lệ.</p>}
              <div className="admin-form-actions">
                <button className="admin-btn admin-btn--primary" type="submit">
                  {savingHomepage ? "Đang lưu…" : "Lưu cấu hình"}
                </button>
              </div>
            </fieldset>
          </form>
        </Modal>
      )}
    </div>
  );
}
