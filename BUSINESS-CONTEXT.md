# BUSINESS CONTEXT — HNEdu

## 1. Mục tiêu và vai trò

HNEdu quản lý một trung tâm tiếng Anh nội bộ. Admin quản lý vận hành; Teacher dạy các lớp được phân công; Student học và theo dõi kết quả, học phí. Đây không phải marketplace.

## 2. Phân cấp đào tạo

Program → Course → Class → Schedule. Mỗi lớp có một giáo viên phụ trách; giáo viên có thể dạy nhiều lớp. Course có tên, mô tả và programId; không còn levelType/levelDetail. Program, Course và Class có visibleOnHomepage. Mô tả nằm ở Course, không nằm ở Class.

## 3. Tài khoản và đăng ký

- Teacher/Student gửi yêu cầu công khai gồm họ tên, email, điện thoại/chương trình quan tâm nếu có; không tự chọn mật khẩu.
- Admin duyệt/từ chối ở registration_requests. Khi duyệt, username là email, mật khẩu được sinh ngẫu nhiên và email được đưa vào hàng đợi.
- Không còn API tự đăng ký /auth/register hoặc duyệt giáo viên qua users.status=PENDING.
- Admin khoá/mở tài khoản. Có sửa hồ sơ, avatar và đổi mật khẩu.
- Quên mật khẩu: link dùng một lần, hiệu lực 15 phút, chỉ lưu hash token; phản hồi không tiết lộ email có tồn tại. Đặt lại mật khẩu thu hồi refresh token và vô hiệu JWT/WebSocket cũ bằng credential_version.
- Tài khoản dùng username không phải email (ví dụ admin) không có địa chỉ khôi phục riêng trong schema hiện tại.

## 4. Lớp học và lịch dạy

- Admin tạo/sửa/đóng lớp, gán giáo viên, thêm học viên; gỡ học viên theo danh sách studentUserIds. Student không tự đăng ký lớp.
- Kiểm tra sĩ số, tài khoản ACTIVE, vai trò phù hợp và đăng ký trùng.
- Admin tạo buổi SCHEDULED. Giáo viên chỉ đề xuất đổi buổi đã có. Admin duyệt hoặc từ chối và hai bên tra cứu lịch sử quyết định.
- Trạng thái lịch: PENDING_APPROVAL, SCHEDULED, CANCELLED, COMPLETED, REJECTED. Student không thấy lịch chờ duyệt/từ chối.
- Chống trùng lịch giáo viên, gồm lịch chờ duyệt; có dời, huỷ và hoàn thành.
- Nhắc trước 30 phút theo giờ Việt Nam, chỉ lịch SCHEDULED của lớp ACTIVE. Gửi tới giáo viên và học viên ACTIVE còn trong lớp qua thông báo và email.
- Chống nhắc trùng theo buổi/người nhận/phiên bản ngày giờ. Dời lịch tạo phiên bản mới; email chờ gửi được kiểm tra lại trước khi gửi. Sau restart có gửi bù nếu buổi chưa bắt đầu.

- Lớp UPCOMING hiển thị riêng với ACTIVE và CLOSED. Admin và giáo viên phụ trách có thể mở buổi học, điểm danh, xem lịch sử và xuất tổng kết lớp.
- Với quiz dùng chung, báo cáo theo lớp chỉ lấy học viên đang ghi danh. Học viên theo dõi tiến bộ theo thời điểm nộp, mỗi quiz được tính một lần. Giải thích do người soạn nhập và chỉ hiển thị cho học viên sau khi nộp.

### Đối chiếu tổng kết lớp

- Chuyên cần bằng số lượt có mặt và đi muộn chia cho số lượt đã điểm danh. Lượt chưa đánh dấu không tham gia phép tính.
- Điểm trung bình chỉ tính bài đã nộp. Khi kiểm tra kết quả, đối chiếu số lượt nộp với sĩ số đang học nhân số quiz được giao, gồm cả quiz cấp khóa.
- Giáo viên tra cứu lịch sử đổi lịch của lớp phụ trách. Khi đề xuất chờ duyệt, lịch hiện tại vẫn có hiệu lực. Khi từ chối, lưu lý do để giáo viên tra cứu.

## 5. Quiz và học liệu

- Quiz thuộc đúng một lớp hoặc một khoá; ba kỹ năng GRAMMAR/VOCABULARY/READING. Mỗi câu đúng một đáp án; Student không thấy đáp án trước khi nộp.
- BE quản lý lượt làm, hạn kết thúc, đáp án tạm và tự chấm khi hết giờ. Reload/nhiều tab không reset thời lượng. Chỉ một kết quả cho học viên/quiz.
- Quiz đã có lượt làm hoặc bài nộp không được sửa/xoá. Có thống kê kết quả từng câu. Chi tiết trong QUIZ-ATTEMPTS.md của BE.
- Học liệu thuộc đúng một trong Course/Class/Schedule; quyền truy cập theo lớp/khoá. Nhận PDF, ảnh, MP3 tối đa 20MB; video dùng link.
- File lưu trên đĩa, cần volume bền vững khi deploy. Học liệu không được đưa vào RAG.

## 6. Thu học phí và chứng chỉ

- Chỉ quản lý thu học phí, công nợ và báo cáo thu học phí; không quản lý chi hoặc lương.
- Tạo học phí theo cả lớp/kỳ, bỏ qua bản ghi đã tồn tại. Trạng thái PAID/PENDING/OVERDUE; OVERDUE do Admin cập nhật.
- Cấp/thu hồi chứng chỉ cho lớp có hasCertificate=true; tối đa một chứng chỉ/học viên/lớp, FE hiển thị và in. Không có tra cứu công khai.

## 7. Thông báo và email

- Thông báo lưu database theo người nhận, có số chưa đọc và trạng thái đọc; WebSocket báo thay đổi inbox, REST khôi phục lịch sử.
- Các sự kiện: đăng ký, lịch, xếp lớp, quiz, học liệu, học phí, chứng chỉ và nhắc lịch. Không dùng dữ liệu giả trong chuông.
- Email lấy mẫu từ email_templates trong DB (6 mã cố định, bật/tắt riêng, nội dung plain text hoặc HTML), điền dữ liệu rồi ghi vào outbox cùng transaction nghiệp vụ; worker chỉ đọc sau commit, có lease và retry tối đa 5 lần.
- Nội dung mail trong outbox được mã hoá AES-GCM và xoá sau khi gửi thành công/huỷ. Không ghi mật khẩu, token vào log.
- Mặc định máy local tắt gửi mail/nhắc lịch tự động. Bật MAIL_DELIVERY_ENABLED và REMINDERS_ENABLED có chủ đích sau khi cấu hình SMTP, FRONTEND_URL; dùng MAIL_TEST_RECIPIENT để giới hạn địa chỉ nhận trong kiểm thử.
- SMTP chấp nhận thư không đồng nghĩa thư chắc chắn nằm trong inbox; cần xác nhận hộp thư thật.

## 8. Trợ giảng AI và phạm vi mở rộng

Trợ giảng AI có trên `/student/chatbot` và `/tutor/chatbot`. Hai vai trò có ngữ cảnh, câu hỏi gợi ý và liên kết điều hướng riêng. BE lưu phiên và tin nhắn theo tài khoản, trả lời qua SSE và hỗ trợ thử lại. FE cho phép mở lại lịch sử và chọn lớp liên quan.
Mẫu email được cấu hình trong PostgreSQL. Màn hình quản trị mẫu email và địa chỉ khôi phục riêng cho tài khoản không dùng email đăng nhập là các phần mở rộng.

Ngoài phạm vi: marketplace, matching AI, RAG, video call tích hợp, speech-to-text và phân tích lỗ hổng kiến thức. Không tự triển khai các mục này.

## 9. Kỹ thuật và tài liệu

React/TypeScript/Vite; Java 26/Spring Boot/PostgreSQL. Không dùng foreign key, service chịu trách nhiệm toàn vẹn dữ liệu. Migration SQL bổ sung chạy thủ công, Hibernate ddl-auto=validate.

FE-INTEGRATION-NOTES.md ở hai repo dùng cùng bản tham chiếu API. README hướng dẫn chạy; tài liệu chuyên đề BE gồm NOTIFICATIONS.md, QUIZ-ATTEMPTS.md, MAIL-RECOVERY.md và API-PERFORMANCE.md.
