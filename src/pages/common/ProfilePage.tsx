import { useUploadProgress } from "../../hooks/useUploadProgress";
import { ProgressButton } from "../../components/motion/ProgressButton";
import { FormErrors } from "../../components/common/FormErrors";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { BackButton } from "../../components/common/BackButton";
import { UserAvatar } from "../../components/common/UserAvatar";
import { useToast } from "../../hooks/useToast";
import { profileService } from "../../services/profileService";
import { useAuth } from "../../hooks/useAuth";
import { useFieldErrors } from "../../hooks/useFieldErrors";
import type { UserProfileResponse, UserStatus } from "../../types/user.types";
import "./ProfilePage.css";

const ROLE_LABEL: Record<string, string> = {
  ADMIN: "Admin",
  TEACHER: "Giáo viên",
  STUDENT: "Học viên",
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

function getErrorMessage(err: unknown, fallback: string): string {
  return isAxiosError(err)
    ? ((err.response?.data as { message?: string; } | undefined)?.message ?? fallback)
    : fallback;
}

export function ProfilePage() {
  const { updateUser } = useAuth();
  const { showToast } = useToast();

  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const upload = useUploadProgress();
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [description, setDescription] = useState("");
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const profileFieldErrors = useFieldErrors();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const passwordFieldErrors = useFieldErrors();

  useEffect(() => {
    profileService
      .getProfile()
      .then((data) => {
        setProfile(data);
        setFullName(data.fullName);
        setPhone(data.phone ?? "");
        setDescription(data.description ?? "");
      })
      .catch((err) => setLoadError(getErrorMessage(err, "Không tải được hồ sơ. Vui lòng thử lại.")))
      .finally(() => setIsLoading(false));
  }, []);

  async function handleProfileSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileSuccess(null);
    profileFieldErrors.clearAll();

    if (!fullName.trim()) {
      profileFieldErrors.setError("fullName", "Vui lòng nhập họ và tên.");
      return;
    }

    setIsSavingProfile(true);
    try {
      const updated = await profileService.updateProfile({
        fullName, phone, ...(profile?.role === "TEACHER" ? {} : { description }),
      });
      setProfile(updated);
      updateUser({ fullName: updated.fullName });
      setProfileSuccess("Cập nhật hồ sơ thành công.");
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleAvatarChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (isUploadingAvatar) return;
    upload.reset();
    setIsUploadingAvatar(true);
    try {
      const updated = await profileService.uploadAvatar(file, upload.onProgress);
      setProfile(updated);
      updateUser({ avatarUrl: updated.avatarUrl });
      showToast("Đã cập nhật ảnh đại diện.");
      upload.setOutcome("success");
    } catch {
      // The API interceptor also surfaces server-provided validation details.
      upload.setOutcome("error");
    } finally {
      setIsUploadingAvatar(false);
    }
  }

  async function handlePasswordSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPasswordSuccess(null);
    passwordFieldErrors.clearAll();

    let hasError = false;
    if (!currentPassword) {
      passwordFieldErrors.setError("currentPassword", "Vui lòng nhập mật khẩu hiện tại.");
      hasError = true;
    }
    if (!newPassword) {
      passwordFieldErrors.setError("newPassword", "Vui lòng nhập mật khẩu mới.");
      hasError = true;
    } else if (newPassword.length < 6) {
      passwordFieldErrors.setError("newPassword", "Mật khẩu mới phải có ít nhất 6 ký tự.");
      hasError = true;
    }
    if (!confirmPassword) {
      passwordFieldErrors.setError("confirmPassword", "Vui lòng nhập lại mật khẩu mới.");
      hasError = true;
    } else if (newPassword !== confirmPassword) {
      passwordFieldErrors.setError("confirmPassword", "Mật khẩu mới nhập lại không khớp.");
      hasError = true;
    }
    if (hasError) return;

    setIsSavingPassword(true);
    try {
      await profileService.changePassword({ currentPassword, newPassword });
      setPasswordSuccess("Đổi mật khẩu thành công.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } finally {
      setIsSavingPassword(false);
    }
  }

  if (isLoading) {
    return (
      <div className="profile-page">
        <h1>Hồ sơ cá nhân</h1>
        <LoadingIndicator />
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div className="profile-page">
        <BackButton />
        <h1>Hồ sơ cá nhân</h1>
        <div className="form-error" role="alert">
          {loadError ?? "Không tải được hồ sơ."}
        </div>
      </div>
    );
  }

  return (
    <div className="profile-page">
      <BackButton />
      <h1>Hồ sơ cá nhân</h1>

      <section className="profile-card">
        <div className="profile-summary">
          <div className="profile-summary-identity">
            <div className="profile-summary-avatar">
              <UserAvatar avatarUrl={profile.avatarUrl} fullName={profile.fullName} size={64} />
              <ProgressButton busy={isUploadingAvatar} percent={upload.percent} outcome={upload.outcome}
                type="button"
                className="admin-btn admin-btn--neutral"
                disabled={isUploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
              >
                Đổi ảnh đại diện
              </ProgressButton>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                hidden
                onChange={handleAvatarChange}
              />
            </div>
            <div>
              <div className="profile-summary-name">{profile.fullName}</div>
              <div className="profile-summary-meta">
                {profile.username} · {ROLE_LABEL[profile.role] ?? profile.role}
              </div>
            </div>
          </div>
          <span className={`status-badge ${STATUS_CLASS[profile.status]}`}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
            </svg>
            {STATUS_LABEL[profile.status]}
          </span>
        </div>
      </section>

      <section className="profile-card">
        <h2>Thông tin cá nhân</h2>
        <form className="profile-form" onSubmit={handleProfileSubmit} noValidate>
          <FormErrors {...profileFieldErrors} />
          <div className="profile-field">
            <label htmlFor="profile-fullname">Họ và tên</label>
            <input

              type="text"
              value={fullName}
              {...profileFieldErrors.fieldProps("fullName", "profile-fullname")}
              onChange={(e) => {
                setFullName(e.target.value);
                profileFieldErrors.clearError("fullName");
              }}
              required autoComplete="name" />

            {profileFieldErrors.errors.fullName && <p id={profileFieldErrors.errorId("fullName")} className="field-error">{profileFieldErrors.errors.fullName}</p>}
          </div>

          <div className="profile-field">
            <label htmlFor="profile-phone">Số điện thoại</label>
            <input
              id="profile-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09xxxxxxxx"
            />
          </div>

          {profile.role !== "TEACHER" && <div className="profile-field">
            <label htmlFor="profile-description">Mô tả</label>
            <textarea
              id="profile-description"
              value={description}
              maxLength={1000}
              rows={4}
              placeholder="Giới thiệu ngắn về bản thân..."
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>}

          {profileSuccess && (
            <div className="form-success" role="status">
              {profileSuccess}
            </div>
          )}

          <button className="profile-submit" type="submit" disabled={isSavingProfile}>
            {isSavingProfile ? "Đang lưu..." : "Lưu thay đổi"}
          </button>
        </form>
      </section>

      <section className="profile-card">
        <h2>Đổi mật khẩu</h2>
        <form className="profile-form" onSubmit={handlePasswordSubmit} noValidate>
          <FormErrors {...passwordFieldErrors} />
          <div className="profile-field">
            <label htmlFor="profile-current-password">Mật khẩu hiện tại</label>
            <input

              type="password"
              autoComplete="current-password"
              value={currentPassword}
              {...passwordFieldErrors.fieldProps("currentPassword", "profile-current-password")}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                passwordFieldErrors.clearError("currentPassword");
              }}
              required />

            {passwordFieldErrors.errors.currentPassword && <p id={passwordFieldErrors.errorId("currentPassword")} className="field-error">{passwordFieldErrors.errors.currentPassword}</p>}
          </div>

          <div className="profile-field">
            <label htmlFor="profile-new-password">Mật khẩu mới</label>
            <input

              type="password"
              autoComplete="new-password"
              value={newPassword}
              {...passwordFieldErrors.fieldProps("newPassword", "profile-new-password")}
              onChange={(e) => {
                setNewPassword(e.target.value);
                passwordFieldErrors.clearError("newPassword");
              }}
              required />

            {passwordFieldErrors.errors.newPassword && <p id={passwordFieldErrors.errorId("newPassword")} className="field-error">{passwordFieldErrors.errors.newPassword}</p>}
          </div>

          <div className="profile-field">
            <label htmlFor="profile-confirm-password">Nhập lại mật khẩu mới</label>
            <input

              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              {...passwordFieldErrors.fieldProps("confirmPassword", "profile-confirm-password")}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                passwordFieldErrors.clearError("confirmPassword");
              }}
              required />

            {passwordFieldErrors.errors.confirmPassword && <p id={passwordFieldErrors.errorId("confirmPassword")} className="field-error">{passwordFieldErrors.errors.confirmPassword}</p>}
          </div>

          {passwordSuccess && (
            <div className="form-success" role="status">
              {passwordSuccess}
            </div>
          )}

          <button className="profile-submit" type="submit" disabled={isSavingPassword}>
            {isSavingPassword ? "Đang đổi..." : "Đổi mật khẩu"}
          </button>
        </form>
      </section>
    </div>
  );
}
