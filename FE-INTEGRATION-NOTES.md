# FE Integration Notes — HNEdu Backend

Tài liệu tham chiếu API hiện tại cho Frontend ghép. Phản ánh đúng trạng thái backend tại thời điểm cập nhật — không phải changelog.

## 0. Quy ước chung

- Mọi response bọc trong `ApiResponse`: `{"code": "1000", "message": "...", "result": ...}`. Lỗi trả `code` khác `"1000"` kèm HTTP status tương ứng (xem mục 9).
- Mọi endpoint (trừ `/api/auth/**`, `/api/public/**`, `GET /api/programs/**`, `GET /api/profile/get-avatar`, và Swagger) yêu cầu header `Authorization: Bearer <accessToken>`.
- **Format ngày giờ trong JSON body không phải ISO**:
  - `LocalDate` → `dd/MM/yyyy`
  - `LocalDateTime` → `dd/MM/yyyy HH:mm:ss`
  - `LocalTime` → `HH:mm:ss`
  - Riêng **query param** kiểu ngày (VD `createdFrom`/`createdTo` ở mục 4) dùng `dd/MM/yyyy`.
- 3 role: `ADMIN`, `TEACHER`, `STUDENT`.
- Upload file: giới hạn **20MB**, chỉ nhận `pdf/jpg/jpeg/png/gif/webp/mp3`; video chỉ nhận link (không upload file video lên server).

## 1. Auth (`/api/auth`) — public, không cần token

### Khôi phục mật khẩu

- POST `/api/auth/forgot-password`: `{email}`; phản hồi chung cho tài khoản tồn tại/không tồn tại, chỉ xác nhận tiếp nhận yêu cầu, không khẳng định đã gửi mail.
- POST `/api/auth/reset-password`: `{token,newPassword}`; mật khẩu 8–72 ký tự và tối đa 72 byte UTF-8. Token hiệu lực 15 phút, dùng một lần; lỗi `1057`/400 nếu không hợp lệ, hết hạn hoặc đã dùng.
- Link FE `/reset-password#token=...`; FE đọc fragment và xoá khỏi thanh địa chỉ. Sau reset, mọi refresh token bị thu hồi; JWT/WebSocket cũ mất hiệu lực.
- Giới hạn yêu cầu: tối thiểu một phút mỗi email, tối đa 5/giờ/email và 5/15 phút/IP. Yêu cầu bị giới hạn vẫn dùng phản hồi chung. Chi tiết trong `MAIL-RECOVERY.md`.
- Email đăng ký/duyệt/từ chối dùng outbox, gửi sau commit và retry. SMTP lỗi không làm mất nghiệp vụ đã commit; lỗi ghi hàng đợi vẫn làm transaction rollback.

| Method | Path | Body | Ghi chú |
|---|---|---|---|
| POST | `/login` | `{username, password}` | Trả `AuthResponse`. `username` = email đã đăng ký |
| POST | `/refresh-token` | `{refreshToken}` | Access token mới hết hạn **15 phút**. Mỗi refresh token chỉ dùng được **1 lần** (rotation) — luôn dùng `refreshToken` mới nhất trả về. |
| POST | `/logout` | — (header Bearer) | Revoke access token hiện tại + toàn bộ refresh token của user (đăng xuất mọi thiết bị) |

`AuthResponse`: `{token, tokenType, expiresInMs, refreshToken, refreshExpiresInMs, userId, username, fullName, role}`

> ⚠️ FE **bắt buộc** phải implement refresh flow — access token chỉ sống 15 phút.

> ⚠️ Breaking change: `POST /api/auth/register` (tự đăng ký chọn username/password) **đã bị xoá**. Thay bằng luồng "Registration Requests" ở mục 1.1 — người dùng không còn tự chọn mật khẩu, Admin duyệt xong hệ thống tự sinh mật khẩu và gửi email.

### 1.1. Registration Requests — đăng ký chờ duyệt (thay cho tự đăng ký)

| Method | Path | Role | Body |
|---|---|---|---|
| POST | `/api/auth/create-registration-request` | public | `{fullName, email, phone?, programId?, role}` — `role`: `TEACHER` hoặc `STUDENT` (không được gửi `ADMIN`) |
| GET | `/api/admin/registration-requests/get-list-pending-registration-request?role=TEACHER\|STUDENT` | ADMIN | Danh sách đang chờ duyệt theo role |
| POST | `/api/admin/registration-requests/approve-registration-request?requestId={requestId}` | ADMIN | Tạo tài khoản, sinh mật khẩu, gửi email cho người đăng ký |
| POST | `/api/admin/registration-requests/reject-registration-request?requestId={requestId}` | ADMIN | Gửi email từ chối cho người đăng ký |

- Khi submit: **không có password trong body** — hệ thống gửi email thông báo tới Admin + email xác nhận "đã nhận yêu cầu" tới người gửi. `email` được validate đúng định dạng (400 nếu sai). `programId` optional — nếu gửi thì phải là 1 Program có thật (404 `PROGRAM_NOT_FOUND` nếu sai id).
- Khi Admin duyệt: tài khoản được tạo với **`username = email`**, mật khẩu **tự sinh ngẫu nhiên 12 ký tự** (có đủ chữ thường/chữ hoa/số/ký tự đặc biệt) và gửi qua email — người dùng không tự đặt mật khẩu lúc đăng ký.
- `RegistrationRequestResponse`: `{id, fullName, email, phone, programId, programName, role, status, requestedAt, reviewedAt}` — `status`: `PENDING | APPROVED | REJECTED`.
- FE cần 2 màn Admin: **Quản lý Giáo viên** và **Quản lý Học viên**, mỗi màn có tab "Chờ duyệt" gọi `GET .../pending?role=...` tương ứng.
- **`GET /api/programs/get-list-program` và `GET /api/programs/get-program?programId={programId}` giờ public (không cần Bearer token)** — để form đăng ký công khai load combobox "Chương trình học". Các method khác (POST/PUT/DELETE) vẫn yêu cầu ADMIN như cũ.

## 2. Hồ sơ cá nhân (`/api/profile`)

| Method | Path | Role | Body |
|---|---|---|---|
| GET | `/get-profile` | mọi role | — |
| POST | `/update-profile` | mọi role | `{fullName, phone?, description?}` |
| POST | `/change-password` | mọi role | `{currentPassword, newPassword}` |
| POST | `/upload-avatar` | mọi role | `multipart/form-data`, field `file` (jpg/jpeg/png/gif/webp) — ảnh cũ bị thay thế |
| GET | `/get-avatar?userId={userId}` | **public**, không cần token | — trả về binary ảnh, dùng trực tiếp làm `src` của `<img>` (không cần gắn `Authorization`) |

`UserProfileResponse`: `{id, username, fullName, phone, role, status, avatarUrl, description}`. `avatarUrl` là `null` nếu chưa upload ảnh. Khi có ảnh, dùng trực tiếp đường dẫn trả về (`/api/profile/get-avatar?userId={userId}&v={version}`) với base URL của BE. Phiên bản đổi khi thay ảnh. URL có phiên bản hiện hành được cache 7 ngày trong trình duyệt. URL thiếu phiên bản hoặc có phiên bản cũ phải xác thực lại bằng ETag.


## 2.1. Danh sách giáo viên công khai (`/api/public/get-list-teacher`)

| Method | Path | Role |
|---|---|---|
| GET | `/api/public/get-list-teacher` | **public**, không cần token |

Chỉ tài khoản giáo viên ACTIVE và được bật hiển thị xuất hiện trên trang chủ. Thứ tự tăng dần theo `displayOrder`, cùng thứ tự thì tài khoản tạo sau xuất hiện trước. Giáo viên chưa cấu hình mặc định hiển thị khi ACTIVE với thứ tự 100.

Admin dùng `GET /api/admin/users/get-list-teacher-homepage-settings` để tải cấu hình đã lưu và `PUT /api/admin/users/update-teacher-homepage-settings?userId={userId}` với JSON `{visibleOnHomepage, displayOrder, introductionVideoUrl?, description?}` để cập nhật. Hai API trả cấu hình dạng `{userId, visibleOnHomepage, displayOrder, introductionVideoUrl, description}`. Thứ tự phải là số nguyên từ 0 đến 9999. ID không thuộc giáo viên trả `USER_NOT_FOUND` / HTTP 404. Video và phần giới thiệu (tối đa 1.000 ký tự) chỉ do Admin cấu hình. TEACHER gửi trường description qua API hồ sơ sẽ nhận HTTP 403. Bỏ trường hoặc gửi null để giữ nội dung cũ, gửi chuỗi rỗng để gỡ. Link sai trả 1068/400.

Chỉ trả giáo viên đang `ACTIVE`, sort theo ngày tạo tài khoản mới nhất trước. Dùng cho trang landing page giới thiệu giáo viên.

`PublicTeacherResponse`: `{id, fullName, description, avatarUrl, introductionVideoUrl}`. FE hiển thị trình phát YouTube ngay khi mở hồ sơ giáo viên có video. Trình phát chờ người xem bấm phát.

## 2.2. Khoá học/lớp học công khai & thống kê trang chủ (`/api/public/get-list-course`, `/api/public/get-list-class`, `/api/public/get-stats`)

| Method | Path | Role |
|---|---|---|
| GET | `/api/public/get-list-course` | **public**, không cần token |
| GET | `/api/public/get-list-class` | **public**, không cần token |
| GET | `/api/public/get-stats` | **public**, không cần token |

`/api/public/get-list-course` trả khoá học có `visibleOnHomepage=true` **và** thuộc Program cũng có `visibleOnHomepage=true`, field giống `CourseResponse` hiện có của `/api/courses`: `{id, programId, programName, name, description, visibleOnHomepage, activeClassCount, createdAt}`.

`/api/public/get-list-class` (mới) trả lớp học công khai để hiển thị trang chủ — chỉ gồm lớp đang `status=ACTIVE`, `visibleOnHomepage=true`, và Course/Program chứa nó cũng phải `visibleOnHomepage=true`. Không có field học phí/sĩ số/giáo viên/mô tả — chỉ dùng để giới thiệu tên lớp theo khoá học. Muốn hiển thị mô tả thì lấy `description` từ `/api/public/get-list-course` qua `courseId`.

`PublicClassResponse`: `{id, courseId, courseName, name}`

> ⚠️ **Breaking change: `visibleOnHomepage` (boolean) là field bắt buộc mới** khi tạo/sửa Program (`POST /api/programs/create-program` v? `PUT /api/programs/update-program?programId={programId}`), Course (`POST /api/courses/create-course` v? `PUT /api/courses/update-course?courseId={courseId}`), và Class (`POST /api/admin/classes/create-class` v? `PUT /api/admin/classes/update-class?classId={classId}`) — đánh dấu mục đó có hiển thị ở trang chủ hay không. Dữ liệu cũ đã có trong DB mặc định `true` (không đổi hành vi hiện tại), nhưng từ nay FE **phải gửi field này** trong mọi request tạo/sửa 3 loại trên, nếu không sẽ nhận lỗi validation.

`/api/public/get-stats` trả object thống kê tổng quan (không phân trang):
```json
{ "openClassCount": 27, "autoGradedQuizCount": 3200, "trackedStudentCount": 128 }
```
- `openClassCount`: số lớp đang `ACTIVE`.
- `autoGradedQuizCount`: tổng số lượt làm quiz (all-time) đã được chấm tự động.
- `trackedStudentCount`: số học viên đang `ACTIVE`.

> ⚠️ **Không có `goalAchievedRate`**: hệ thống hiện chưa track khái niệm "mục tiêu band điểm" cho học viên, nên field này không được trả về — FE bỏ số liệu "tỉ lệ đạt mục tiêu" khỏi UI thống kê.

## 3. Quản lý người dùng — Admin (`/api/admin/users`, chỉ `ADMIN`)

| Method | Path | Ghi chú |
|---|---|---|
| GET | `/get-list-user?role=TEACHER\|STUDENT\|ADMIN` | Danh sách user đã có tài khoản; `role` optional, không truyền thì trả toàn bộ |
| POST | `/lock-user?userId={userId}` | Khoá tài khoản (không khoá được Admin) |
| POST | `/unlock-user?userId={userId}` | Mở khoá |

`AdminUserResponse`: `{id, username, fullName, phone, role, status, createdAt, avatarUrl, description}`

> ⚠️ `/pending-teachers`, `/{id}/approve`, `/{id}/reject` trên `/api/admin/users/get-list-user` **đã bị xoá** — phần "chờ duyệt" giờ nằm ở Registration Requests (mục 1.1), áp dụng cho cả Teacher lẫn Student.

## 4. Phân cấp Program → Course → Class → Schedule

Cấu trúc: **Program** (chương trình đào tạo) chứa nhiều **Course** (khoá học), mỗi Course chứa nhiều **Class** (lớp học cụ thể, có 1 Teacher phụ trách), mỗi Class có nhiều **Schedule** (buổi học).

### 4.1. Program (`/api/programs`)

| Method | Path | Role |
|---|---|---|
| GET | `/get-list-program`, `/get-program?programId={programId}` | **public**, không cần token |
| POST | `/create-program` | ADMIN |
| PUT | `/update-program?programId={programId}` | ADMIN |
| DELETE | `/delete-program?programId={programId}` | ADMIN |

- Request (Create/Update): `{name, description?, visibleOnHomepage}`
- `ProgramResponse`: `{id, name, description, visibleOnHomepage, createdAt}`

### 4.2. Course (`/api/courses`)

| Method | Path | Role |
|---|---|---|
| GET | `/get-list-course`, `/get-course?courseId={courseId}` | mọi role |
| POST | `/create-course` | ADMIN |
| PUT | `/update-course?courseId={courseId}` | ADMIN |
| DELETE | `/delete-course?courseId={courseId}` | ADMIN |

- Create: `{programId, name, description?, visibleOnHomepage}`. Update: `{name, description?, visibleOnHomepage}` (không đổi được `programId`).
- `CourseResponse`: `{id, programId, programName, name, description, visibleOnHomepage, activeClassCount, createdAt}`
- Course **không có** field phân loại trình độ (không `levelType`/`levelDetail`) — chỉ có tên.
- `description` (string, optional, có thể `null`) — mô tả khoá học, dùng cho trang chủ (`/api/public/get-list-course`).
- `activeClassCount` (number, chỉ có trong response, không gửi khi tạo/sửa) — số lớp học thuộc khoá học đang `status=ACTIVE`. Không lọc theo `visibleOnHomepage` của lớp khi đếm.

### 4.3. Class (`/api/classes`, quản trị tại `/api/admin/classes`)

**Tạo/sửa/đóng lớp — chỉ ADMIN:**

| Method | Path | Body |
|---|---|---|
| POST | `/api/admin/classes/create-class` | `{courseId, name, teacherId, tuitionFee, maxStudents, hasCertificate, visibleOnHomepage}` |
| PUT | `/api/admin/classes/update-class?classId={classId}` | `{name, teacherId, tuitionFee, maxStudents, hasCertificate, visibleOnHomepage}` (không đổi `courseId`) |
| POST | `/api/admin/classes/close-class?classId={classId}` | — |
| POST | `/api/admin/classes/create-schedule?classId={classId}` | Xếp lịch trực tiếp, status `SCHEDULED` ngay (xem mục 4.4) |

**Xem lớp — mọi role, có tìm kiếm/lọc:**

`GET /api/classes/get-list-class` — query param đều optional, không truyền gì thì trả toàn bộ:

| Param | Kiểu tìm | Ghi chú |
|---|---|---|
| `name` | Tương đối (contains, không phân biệt hoa/thường) | Tên lớp |
| `teacherName` | Tương đối (contains, không phân biệt hoa/thường) | Tên giáo viên |
| `createdFrom`, `createdTo` | Tương đối (khoảng ngày, `dd/MM/yyyy`) | Ngày tạo lớp |
| `courseId` | Tuyệt đối (exact) | Dùng cho combobox Khoá học |
| `status` | Tuyệt đối (exact: `ACTIVE`/`CLOSED`) | Dùng cho combobox Trạng thái |

VD: `GET /api/classes/get-list-class?name=ielts&status=ACTIVE&courseId=3&createdFrom=01/10/2026&createdTo=31/10/2026`

Các endpoint khác:

| Method | Path | Role |
|---|---|---|
| GET | `/api/classes/get-list-my-class` | mọi role — Teacher: lớp đang dạy; Student: lớp được gán vào |
| GET | `/api/classes/get-class?classId={classId}` | mọi role |

**Gán/gỡ học viên vào lớp — chỉ ADMIN** (học viên không tự đăng ký):

| Method | Path | Body |
|---|---|---|
| POST | `/api/admin/classes/enroll-student?classId={classId}` | `{studentUserId}` |
| POST | `/api/admin/classes/drop-students?classId={classId}` | `{studentUserIds: number[]}` |

> ⚠️ Breaking change: `POST /api/classes/{id}/enroll` và `/drop` (role STUDENT) đã **bị xoá**. Màn "Đăng ký lớp" phía Student cần gỡ bỏ; thay bằng màn Admin chọn học viên + lớp để gán.

`ClassResponse`: `{id, courseId, name, teacherId, teacherName, tuitionFee, maxStudents, currentStudents, hasCertificate, visibleOnHomepage, status, createdAt, students}`

> ⚠️ Breaking change: `hasCertificate` (boolean) là field **bắt buộc** mới trong body tạo/sửa lớp (`POST /api/admin/classes/create-class` v? `PUT /api/admin/classes/update-class?classId={classId}`) — đánh dấu lớp này có cấp chứng chỉ khi hoàn thành hay không. Các lớp cũ đã có trong DB mặc định `false` (cần Admin bật lại thủ công cho lớp nào cần).
>
> ⚠️ `description` **đã bị bỏ khỏi Class** — chuyển sang nằm ở Course (mục 4.2). Nếu FE đã dùng `description` trong `ClassResponse`/form tạo-sửa lớp từ trước, cần đổi sang lấy/sửa `description` ở Course.
>
> ⚠️ Breaking change: `visibleOnHomepage` (boolean) cũng là field **bắt buộc** mới trong body tạo/sửa lớp — xem mục 2.2 để biết cách field này (cùng field cùng tên ở Program/Course) điều khiển `/api/public/get-list-course` và `/api/public/get-list-class`.

### 4.4. Schedule (buổi học)

Lịch có **2 nguồn tạo**: Admin tạo thẳng (auto duyệt) hoặc Teacher gửi yêu cầu (chờ Admin duyệt).

| Method | Path | Role | Ghi chú |
|---|---|---|---|
| POST | `/api/admin/classes/create-schedule?classId={classId}` | ADMIN | Tạo thẳng, status `SCHEDULED` |
| POST | `/api/schedules/create-reschedule-request?scheduleId={scheduleId}` | TEACHER | Submit a change for an existing session |
| GET | `/api/schedules/get-list-my-reschedule-request?classId={classId}` | TEACHER | List own pending requests for the class |
| GET | `/api/schedules/get-list-reschedule-request` | ADMIN | List pending reschedule requests |
| POST | `/api/schedules/approve-reschedule-request?requestId={requestId}` | ADMIN | Apply the proposed schedule change |
| POST | `/api/schedules/reject-reschedule-request?requestId={requestId}` | ADMIN | Reject with a reason |
| PUT | `/api/admin/schedules/reschedule-schedule?scheduleId={scheduleId}` | ADMIN | Dời lịch (chỉ khi `SCHEDULED`) |
| POST | `/api/admin/schedules/cancel-schedule?scheduleId={scheduleId}` | ADMIN | `SCHEDULED` → `CANCELLED` |
| POST | `/api/schedules/complete-schedule?scheduleId={scheduleId}` | ADMIN/TEACHER | `SCHEDULED` → `COMPLETED` |
| GET | `/api/schedules/get-list-upcoming-schedule` | mọi role | Lịch `SCHEDULED` sắp tới của user |
| GET | `/api/classes/get-list-class-schedule?classId={classId}` | mọi role (theo quyền lớp) | Lịch của 1 lớp |

- Request tạo/dời lịch: `{sessionDate, startTime, endTime, note?}`
- `schedule.status`: `PENDING_APPROVAL | SCHEDULED | CANCELLED | COMPLETED | REJECTED`. Student **không thấy** lịch `PENDING_APPROVAL`/`REJECTED` khi xem lịch lớp.
- `ScheduleResponse`: `{id, classId, className, sessionDate, startTime, endTime, status, note}`

## 5. Quiz

> **Giới hạn thời gian do BE quản lý:** FE phải POST `/api/quizzes/start-attempt?quizId={quizId}` để bắt đầu, PUT `/api/quizzes/save-attempt-answer?quizId={quizId}` với `{questionId,selectedChoiceId}` để lưu từng câu, GET `/api/quizzes/get-attempt?quizId={quizId}` để khôi phục. POST `/api/quizzes/submit-quiz?quizId={quizId}` chấm đáp án đã lưu, không lấy đáp án từ body cũ. Mốc giờ attempt dùng ISO UTC. Quiz đã có lượt làm/bài nộp không sửa/xoá được (`1056`/409). Xem `QUIZ-ATTEMPTS.md`; FE trong repository đã ghép.

> Danh sách quiz đã được tối ưu truy vấn theo lô. Với lớp cũ chưa có `courseId`, chỉ trả quiz thuộc chính lớp đó; không lấy thêm mọi quiz có `courseId=null` và không trả trùng. Response fields, phân quyền và mã lỗi không đổi. `/api/courses` cũng đã được gom truy vấn, giữ nguyên response. Xem `API-PERFORMANCE.md` để biết kết quả đo.

| Method | Path | Role | Ghi chú |
|---|---|---|---|
| POST | `/api/quizzes/create-class-quiz?classId={classId}` | ADMIN/TEACHER (chủ lớp) | Tạo quiz riêng cho 1 lớp + câu hỏi + lựa chọn |
| GET | `/api/quizzes/get-list-class-quiz?classId={classId}` | mọi role có quyền lớp | Trả cả quiz riêng của lớp **và** quiz của khoá học chứa lớp này. Student không thấy đáp án đúng |
| POST | `/api/quizzes/create-course-quiz?courseId={courseId}` | ADMIN/TEACHER (dạy ≥1 lớp thuộc khoá học) | Tạo quiz cho **cả khoá học** — mọi lớp thuộc khoá học đều thấy và làm được |
| GET | `/api/quizzes/get-list-course-quiz?courseId={courseId}` | mọi role có quyền khoá học | Chỉ trả quiz tạo riêng cho khoá học (không gồm quiz riêng từng lớp) — dùng cho màn quản lý đề |
| GET | `/api/quizzes/get-quiz?quizId={quizId}` | mọi role có quyền lớp/khoá học | — |
| PUT | `/api/quizzes/update-quiz?quizId={quizId}` | ADMIN/TEACHER (chủ lớp hoặc dạy 1 lớp thuộc khoá học) | Thay toàn bộ câu hỏi/lựa chọn |
| DELETE | `/api/quizzes/delete-quiz?quizId={quizId}` | ADMIN/TEACHER (chủ lớp hoặc dạy 1 lớp thuộc khoá học) | — |
| POST | `/api/quizzes/submit-quiz?quizId={quizId}` | STUDENT | Nộp bài, tự chấm điểm, chỉ nộp 1 lần |
| GET | `/api/quizzes/get-my-submission?quizId={quizId}` | STUDENT | Kết quả bài của mình |
| GET | `/api/quizzes/get-list-submission?quizId={quizId}` | ADMIN/TEACHER | Danh sách bài nộp |
| GET | `/api/quizzes/get-quiz-statistics?quizId={quizId}` | ADMIN/TEACHER | % đúng theo từng câu |

**Tạo/cập nhật quiz** — `CreateQuizRequest`/tương tự cho Update:
```json
{
  "title": "Grammar Test - Unit 5",
  "skillType": "GRAMMAR",            // GRAMMAR | VOCABULARY | READING
  "dueDate": "01/10/2026 23:59:00",  // optional, dd/MM/yyyy HH:mm:ss
  "timeLimitMinutes": 30,             // optional
  "questions": [
    {
      "questionText": "What is the past tense of 'go'?",
      "choices": [
        { "choiceText": "went", "isCorrect": true },
        { "choiceText": "goed", "isCorrect": false }
      ]
    }
  ]
}
```
Mỗi câu hỏi **phải có đúng 1** `isCorrect: true`.

**Nộp bài** — POST `/api/quizzes/submit-quiz?quizId={quizId}` không cần body; BE chấm các đáp án tạm đã lưu trong lượt làm. Body cũ được chấp nhận nhưng không ghi đè đáp án. Phải bắt đầu lượt làm và lưu từng câu bằng API attempt trước khi nộp; xem `QUIZ-ATTEMPTS.md`.

**Response**:
- `QuizResponse`: `{id, classId, courseId, title, skillType, createdBy, dueDate, timeLimitMinutes, createdAt, questions: [QuizQuestionResponse], submitted, score}` — đúng 1 trong 2 field `classId`/`courseId` có giá trị, field còn lại là `null` tuỳ quiz thuộc lớp hay thuộc khoá học.
  - `submitted` (Boolean) và `score` (BigDecimal): **chỉ có giá trị khi request là của STUDENT và gọi qua `GET /api/quizzes/get-list-class-quiz?classId={classId}`** — `submitted=true/false` tuỳ đã nộp bài hay chưa, `score` là điểm nếu đã nộp (null nếu chưa nộp). Ở mọi trường hợp/endpoint khác (ADMIN/TEACHER xem, hoặc `GET /api/quizzes/get-quiz?quizId={quizId}`, `GET /api/quizzes/get-list-course-quiz?courseId={courseId}`), 2 field này luôn là `null` (không áp dụng).
- `QuizQuestionResponse`: `{id, questionText, explanation, orderIndex, choices: [QuizChoiceResponse]}`
- `QuizChoiceResponse`: `{id, choiceText, isCorrect}` — Student xem trước khi nộp bài sẽ luôn thấy `isCorrect: false`
- `QuizSubmissionResponse`: `{id, quizId, studentUserId, studentName, submittedAt, score, totalCorrect, totalQuestions, answers: [QuizAnswerResultResponse]}`
- `QuizAnswerResultResponse`: `{questionId, questionText, explanation, selectedChoiceId, selectedChoiceText, correctChoiceId, correctChoiceText, isCorrect}`
- `QuestionStatResponse`: `{questionId, questionText, totalSubmissions, totalCorrect, correctPercentage}`

## 6. Học liệu (Course Documents) — 3 cấp: Course / Class / Schedule

| Method | Path | Role | Ghi chú |
|---|---|---|---|
| POST | `/api/documents/upload-course-document?courseId={courseId}` | ADMIN | multipart, field `file` |
| POST | `/api/documents/add-course-video-link?courseId={courseId}` | ADMIN | `{fileName, url}` |
| GET | `/api/documents/get-list-course-document?courseId={courseId}` | Admin / Teacher dạy 1 lớp bất kỳ thuộc Course / Student đã đăng ký 1 lớp bất kỳ thuộc Course | — |
| POST | `/api/documents/upload-class-document?classId={classId}` | ADMIN/TEACHER (chủ lớp) | multipart, field `file` |
| POST | `/api/documents/add-class-video-link?classId={classId}` | ADMIN/TEACHER (chủ lớp) | `{fileName, url}` |
| GET | `/api/documents/get-list-class-document?classId={classId}` | Admin/Teacher/Student có quyền lớp | — |
| POST | `/api/documents/upload-schedule-document?scheduleId={scheduleId}` | ADMIN/TEACHER (chủ lớp) | multipart, field `file` |
| POST | `/api/documents/add-schedule-video-link?scheduleId={scheduleId}` | ADMIN/TEACHER (chủ lớp) | `{fileName, url}` |
| GET | `/api/documents/get-list-schedule-document?scheduleId={scheduleId}` | Admin/Teacher/Student có quyền lớp | — |
| GET | `/api/documents/download-document?documentId={documentId}` | theo quyền của cấp tương ứng | Không áp dụng cho `VIDEO_LINK` |
| DELETE | `/api/documents/delete-document?documentId={documentId}` | ADMIN (nếu cấp Course) hoặc ADMIN/TEACHER chủ lớp (nếu cấp Class/Schedule) | — |

`CourseDocumentResponse`: `{id, courseId, classId, scheduleId, uploadedBy, uploaderName, fileName, fileType, url, uploadedAt}` — đúng 1 trong 3 field `courseId`/`classId`/`scheduleId` có giá trị, còn lại `null`. `fileType`: `PDF | IMAGE | MP3 | VIDEO_LINK`. `url` là link download tương đối (`/api/documents/download-document?documentId={documentId}`) hoặc link video gốc nếu `VIDEO_LINK`.

## 6.1. Quản lý học phí

| Method | Path | Role | Ghi chú |
|---|---|---|---|
| POST | `/api/admin/payments/create-class-payment?classId={classId}` | ADMIN | Tạo học phí **cho cả lớp**. `{period, amount?}` — tạo bản ghi `PENDING` cho mọi học viên đang ACTIVE trong lớp. `amount` bỏ trống sẽ lấy theo `tuitionFee` của lớp. Học viên nào đã có bản ghi cho đúng `period` này rồi thì bị bỏ qua (không tạo trùng) — gọi lại an toàn, response chỉ trả về các bản ghi **mới tạo** (có thể là mảng rỗng nếu không có gì mới) |
| GET | `/api/admin/payments/get-list-student-class-payment?classId={classId}&studentUserId={studentUserId}` | ADMIN | Lịch sử học phí của 1 học viên trong 1 lớp |
| GET | `/api/admin/payments/get-list-payment?classId=&status=&period=` | ADMIN | Toàn bộ bản ghi, 3 tham số đều optional, không truyền gì trả hết |
| PUT | `/api/admin/payments/update-payment?paymentId={paymentId}` | ADMIN | Thay toàn bộ `{period, amount, paymentDate, status}` — dùng để đánh dấu `PAID` cho từng học viên |
| DELETE | `/api/admin/payments/delete-payment?paymentId={paymentId}` | ADMIN | — |
| GET | `/api/profile/get-list-payment` | STUDENT | Lịch sử/công nợ học phí của chính mình, gồm cả lớp đã drop |

`TuitionPaymentResponse`: `{id, enrollmentId, classId, className, studentUserId, studentName, amount, paymentDate, period, status}`. `status`: `PAID \| PENDING \| OVERDUE` — `OVERDUE` do Admin tự set thủ công, hệ thống không tự động chuyển trạng thái theo ngày. `paymentDate` là `dd/MM/yyyy`, `null` nếu chưa thanh toán.

Chỉ Admin tạo/sửa/xoá được bản ghi học phí (Teacher không có quyền). **Tạo mới luôn theo cả lớp** (1 lần gọi tạo cho toàn bộ học viên ACTIVE của lớp theo 1 kỳ), không còn API tạo riêng cho từng học viên — việc đánh dấu đã đóng tiền (`PAID`) vẫn làm theo từng bản ghi qua `PUT /api/admin/payments/update-payment?paymentId={paymentId}`.

## 6.2. Chứng chỉ hoàn thành khoá học

| Method | Path | Role | Ghi chú |
|---|---|---|---|
| POST | `/api/admin/certificates/issue-certificate?classId={classId}&studentUserId={studentUserId}` | ADMIN | Cấp chứng chỉ (không cần body). Lớp phải có `hasCertificate=true`, học viên phải đã từng đăng ký lớp, và chưa từng được cấp chứng chỉ cho lớp này |
| GET | `/api/admin/certificates/get-list-certificate?classId=&courseId=&studentId=` | ADMIN | Toàn bộ chứng chỉ đã cấp, 3 tham số đều optional |
| DELETE | `/api/admin/certificates/delete-certificate?certificateId={certificateId}` | ADMIN | Thu hồi (dùng khi cấp nhầm); sau khi xoá có thể cấp lại cho đúng học viên+lớp đó |
| GET | `/api/profile/get-list-certificate` | STUDENT | Chứng chỉ của chính mình |

`CertificateResponse`: `{id, certificateNumber, enrollmentId, classId, className, courseId, courseName, studentUserId, studentName, issuedAt}`. `certificateNumber` tự sinh, format `HNEDU-{năm}-{6 chữ số}` (vd `HNEDU-2026-000123`), duy nhất toàn hệ thống. Không có file PDF đính kèm — chỉ trả dữ liệu, FE tự dựng giao diện hiển thị/in.

**Lớp học có field mới `hasCertificate`** (xem mục 4.3) — chỉ lớp có `hasCertificate=true` mới cấp được chứng chỉ, nếu không sẽ nhận lỗi `CLASS_HAS_NO_CERTIFICATE` (1054). Mỗi học viên chỉ được cấp **tối đa 1 chứng chỉ/lớp** — cấp lần 2 nhận lỗi `CERTIFICATE_ALREADY_ISSUED` (1052). Không có tra cứu công khai theo số hiệu.

## 6.3. Thông báo realtime

- `GET /api/notifications/get-list-notification?page=0&size=20` → `{items, totalElements, totalPages, unreadCount}` trong `ApiResponse.result`.
- `GET /api/notifications/get-unread-count` → số chưa đọc.
- `PATCH /api/notifications/mark-as-read?notificationId={notificationId}` và `PATCH /api/notifications/mark-all-as-read` → đánh dấu đã đọc, chỉ cho tài khoản hiện tại.
- Item: `{id, type, title, message, targetPath, createdAt, readAt}`. Riêng timestamp thông báo dùng ISO 8601 có offset `+07:00`; `readAt` có thể null.
- WebSocket `/ws`: JWT trong STOMP CONNECT header `Authorization`, subscribe `/user/queue/notifications`. Nhận `{type: "INBOX_CHANGED"}` thì tải lại inbox. Không gửi token trong URL, không subscribe hộ người khác.
- Mã mới `1055` / HTTP 404: thông báo không tồn tại hoặc không thuộc tài khoản. Phân trang sai trả `1001` / HTTP 400.
- FE đã ghép dữ liệu thật, tự reconnect, đồng bộ đã đọc giữa các tab, và dùng chung luồng refresh token với REST. Chi tiết vận hành: `NOTIFICATIONS.md`.
- Phạm vi tài chính chỉ thu học phí/công nợ; tên báo cáo là **Báo cáo thu học phí**.

## 7. Trợ giảng AI

- STUDENT dùng `/student/chatbot`, TEACHER dùng `/tutor/chatbot`. Gửi Bearer token cho mọi API chatbot. Quyền phiên và lớp do BE kiểm tra.
- `GET /api/chatbot/get-sessions?page=0&size=20` liệt kê phiên. `POST /api/chatbot/create-session` nhận `{title?}`, trả HTTP 201. `DELETE /api/chatbot/delete-session?sessionId={sessionId}` xóa phiên và tin nhắn.
- `GET /api/chatbot/get-messages?sessionId={sessionId}` hỗ trợ `before` (ID nhỏ hơn) và `size`. Thông tin điều hướng trả trong `action` riêng với nội dung chat.
- `POST /api/chatbot/send-message?sessionId={sessionId}` nhận `{requestId, content, classId?}`. `POST /api/chatbot/retry-message?sessionId={sessionId}&requestId={requestId}` thử lại với UUID cũ khi phản hồi ở trạng thái FAILED hoặc INTERRUPTED.
- Hai API POST gửi tin nhắn trả SSE với các sự kiện `start`, `delta`, `done` hoặc `error`. Nếu mất kết nối trước `done`, FE tải lại lịch sử để xác định trạng thái. Xem `CHATBOT.md` trong repo BE để biết cấu hình nhà cung cấp và mã lỗi.
- Lỗi chatbot trước khi mở luồng SSE gồm `1061` / 404 (phiên không tồn tại hoặc không có quyền), `1062` / 409 (yêu cầu trùng, đang xử lý hoặc thử lại không hợp lệ), `1063` / 429 (vượt giới hạn) và `1064` / 503 (tạo phản hồi đang tắt). Sự kiện SSE `error` có thể mang mã `1065`.

## 7.1. Lời chia sẻ trên trang chủ

| Method | URL | Quyền |
|---|---|---|
| GET | `/api/public/get-list-testimonial` | Công khai, chỉ bản đã bật hiển thị |
| GET | `/api/public/get-testimonial-image?testimonialId={id}` | Công khai nếu bản ghi đã bật hiển thị và có ảnh |
| GET | `/api/admin/testimonials/get-list-testimonial` | Admin, gồm bản nháp |
| GET | `/api/admin/testimonials/get-testimonial-image?testimonialId={id}` | Admin, ảnh của cả bản nháp |
| POST | `/api/admin/testimonials/create-testimonial` | Admin |
| PUT | `/api/admin/testimonials/update-testimonial?testimonialId={id}` | Admin |
| DELETE | `/api/admin/testimonials/delete-testimonial?testimonialId={id}` | Admin |

POST và PUT dùng multipart với phần JSON `testimonial` gồm `author`, `authorContext`, `quote`, `displayOrder`, `published`, `removeImage`, và phần `image` tùy chọn. Hỗ trợ JPG/PNG tối đa 10 MB và 12 triệu pixel. BE xác định định dạng bằng magic bytes và kiểm tra giải mã ảnh. PUT giữ ảnh hiện tại khi thiếu phần `image` và `removeImage=false`. Gửi `removeImage=true` để bỏ ảnh, hoặc gửi tệp mới để thay ảnh. Danh sách và kết quả lưu trả `id, author, authorContext, quote, displayOrder, published, hasImage`. Danh sách sắp theo `displayOrder`, rồi `id`. API ảnh trả dữ liệu nhị phân. Lỗi `1066`/404 khi không tìm thấy mục hoặc ảnh. Lỗi `1067`/400 khi ảnh không hợp lệ.

## 8. Mã lỗi (`ApiResponse.code`)

Toàn bộ lỗi trả về dạng `{"code": "<mã>", "message": "<mô tả>"}` kèm HTTP status đúng:

| Code | HTTP | Ý nghĩa |
|---|---|---|
| 1001 | 400 | Validation lỗi (kèm `result` map field→message) |
| 1002 | 409 | Username đã tồn tại |
| 1003 | 401 | Sai username/password |
| 1005 | 403 | Tài khoản chờ duyệt |
| 1006 | 403 | Tài khoản bị khoá |
| 1014 | 404 | Không tìm thấy lớp học |
| 1015 | 400 | User gán làm giáo viên không hợp lệ |
| 1016 | 409 | Lớp đã đóng |
| 1017 | 409 | Lớp đã đủ học viên |
| 1018 | 409 | Học viên đã đăng ký lớp này |
| 1020 | 404 | Không tìm thấy lịch dạy |
| 1022 | 409 | Trùng lịch dạy |
| 1024 | 403 | Không có quyền truy cập lớp học này |
| 1025 | 404 | Không tìm thấy quiz |
| 1026 | 400 | Câu hỏi quiz phải có đúng 1 đáp án đúng |
| 1027 | 409 | Đã nộp bài quiz này rồi |
| 1029 | 400 | Câu trả lời quiz không hợp lệ |
| 1030 | 400 | Quá hạn nộp bài quiz |
| 1031 | 404 | Không tìm thấy học liệu |
| 1032 | 400 | Sai định dạng file upload |
| 1033 | 400 | File vượt quá 20MB |
| 1035 | 400 | Học liệu là link video, không tải file được |
| 1036 | 401 | Refresh token không hợp lệ/hết hạn/đã dùng |
| 1037 | 401 | Chưa đăng nhập / access token hết hạn |
| 1038 | 404 | Không tìm thấy chương trình đào tạo |
| 1039 | 404 | Không tìm thấy khoá học |
| 1040 | 403 | Không có quyền thực hiện thao tác (role không đủ) |
| 1041 | 400 | User gán làm học viên không hợp lệ |
| 1042 | 404 | Không tìm thấy endpoint (route không tồn tại) |
| 1043 | 404 | Không tìm thấy yêu cầu đăng ký |
| 1044 | 409 | Yêu cầu đăng ký không ở trạng thái chờ duyệt (đã duyệt/từ chối rồi) |
| 1045 | 409 | Email này đã có yêu cầu đăng ký khác đang chờ duyệt |
| 1046 | 403 | Không có quyền truy cập khoá học này |
| 1047 | 400 | Sai định dạng file ảnh đại diện |
| 1048 | 500 | Tải ảnh đại diện lên thất bại |
| 1049 | 404 | User chưa có ảnh đại diện |
| 1050 | 404 | Không tìm thấy bản ghi học phí |
| 1051 | 405 | HTTP method không được hỗ trợ cho endpoint này |
| 1052 | 409 | Học viên đã được cấp chứng chỉ cho lớp này |
| 1053 | 404 | Không tìm thấy chứng chỉ |
| 1054 | 400 | Lớp học này không có chứng chỉ |
| 1055 | 404 | Notification not found or belongs to another account |
| 1056 | 409 | Quiz already has attempts/submissions; editing/deleting is locked |
| 1057 | 400 | Password reset token invalid, expired or already used |
| 1058 | 409 | Program still has courses; deletion rejected |
| 1059 | 409 | Course still has classes (including CLOSED); deletion rejected |
| 1060 | 409 | Maximum class capacity is below ACTIVE enrollment count |
| 9999 | 500 | Lỗi không xác định |

### System audit fixes — 2026-11-18

- `GET /api/classes/get-class?classId={classId}`: ADMIN, assigned TEACHER, or ACTIVE enrolled STUDENT only; outsiders receive 403/code 1024.
- `GET /api/classes/get-list-class`: registration catalog remains available; `students=[]` for users other than ADMIN or the assigned TEACHER. `currentStudents` remains the actual count, not the redacted array length.
- Parent deletion returns 409/1058 or 1059 when dependencies exist. Capacity reduction below ACTIVE enrollment returns 409/1060. Preserve the row/form on rejection and display `message`.
- Malformed JSON/date/query conversion returns 400/1001. Schedule conflicts, including conflicting teacher reassignment, return 409/1022.
- Successful request/response shapes are unchanged. Permissions and invalid-write rejection are stricter. Writes are serialized in PostgreSQL; concurrent requests can now receive the documented conflicts instead of both succeeding.

## Tổng kết lớp, lịch sử đổi lịch và giải thích quiz

- ADMIN và TEACHER dùng GET `/api/quizzes/get-class-report?classId=…`. Kết quả gồm `students`, `quizzes`, `submissions`, `questions` và `attendance` (scheduleId, date, startTime, studentId, status). Chỉ tính ghi danh ACTIVE và buổi SCHEDULED hoặc COMPLETED. FE xuất Excel và PDF từ dữ liệu lớp này.
- **Thay đổi tương thích** — Khi TEACHER đọc quiz cấp khóa bằng GET `/api/quizzes/get-list-submission` hoặc `/api/quizzes/get-quiz-statistics`, gửi cả `quizId` và `classId`. Thiếu lớp hoặc sai quyền trả 403 (1024). Quiz riêng dùng lớp gắn với quiz. ADMIN có thể bỏ classId để xem toàn bộ.
- GET `/api/schedules/get-reschedule-history` trả đề xuất mới nhất trước, có status, requestedAt, reviewedAt và rejectionReason. TEACHER cần classId và chỉ thấy đề xuất của mình ở lớp phụ trách. ADMIN có thể lọc classId. Các API danh sách chờ duyệt giữ nguyên.
- POST `/api/quizzes/create-class-quiz`, POST `/api/quizzes/create-course-quiz` và PUT `/api/quizzes/update-quiz` nhận `questions[].explanation` tùy chọn, tối đa 2.000 ký tự. STUDENT chỉ nhận giải thích trong kết quả đã nộp, trường `answers[].explanation`. GET `/api/quizzes/get-list-class-quiz` trả thêm submittedAt của bài đã nộp cho học viên.
- Database cũ cần chạy `hn-edu-be/src/main/resources/db/add-quiz-explanation.sql` trước khi khởi động phiên bản mới.

### Kiểm tra tổng kết từ giao diện

1. Từ chi tiết buổi học, mở kết quả quiz và kiểm tra cả classId lẫn quizId trên URL. Đổi lớp và xác nhận kết quả của lớp trước đã được thay thế.
2. So sánh cùng một lớp tại `/tutor/quizzes/results?classId=…` và `/admin/quizzes/results?classId=…`. Kiểm tra số lượt nộp, điểm trung bình, lịch sử điểm danh và tệp xuất. FE tạo Excel và PDF từ phản hồi tổng kết.
3. Mở `/student` bằng tài khoản đã nộp bài. Đối chiếu điểm theo ngày với `/student/quizzes/{quizId}/result`. Chỉ xem được giải thích sau khi nộp và khi câu hỏi có giải thích.
