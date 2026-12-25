# Bảng điểm đánh giá VJU ClubHub — 24/12/2026

Cơ sở chấm: `main` tại `e0e2334`, cổng kiểm tra chạy lại ngày 24/12, production kiểm tra từ bên ngoài (không đăng nhập), kết quả kiểm tra Admin production ngày 08/12 (mục 7, `danh-gia-he-thong-localhost-production-2026-12-08.md`).

## 1. Số liệu đo được hôm nay

| Hạng mục | Kết quả |
|---|---|
| Test backend (PostgreSQL 16 Testcontainers) | 870/870 đạt |
| Test frontend | 199/199 đạt |
| Hợp đồng API (OpenAPI ↔ catalog ↔ controller) | 16/16 đạt |
| Lint, typecheck | Đạt |
| Quy mô | 40 controller, 82 service, 312 operation OpenAPI, Flyway V1..V84 |
| Production | Frontend 200 (0,24 s); API trả 401 khi chưa đăng nhập; có HSTS, CSP, X-Frame-Options |

## 2. Điểm theo tiêu chí (thang 10)

| Tiêu chí | Trọng số | Điểm | Lý do chính |
|---|---|---|---|
| Độ phủ chức năng so với đặc tả | 20% | 8,5 | 168/170 PBI. PB-96 (Facebook) chờ Meta duyệt, PB-126 thuộc giai đoạn 2. |
| Logic nghiệp vụ | 15% | 8,0 | Đã sửa 3 lỗi nặng: bỏ qua duyệt Đoàn, CLB tự đặt điểm ĐRL, chốt sổ trước giờ bắt đầu. Còn các lỗi chưa kiểm lại: số liệu dashboard lệch nhau, sự kiện đã qua không tự kết thúc, hạn đăng ký được trùng giờ bắt đầu. |
| Dễ dùng | 15% | 7,5 | Responsive đạt từ 320 đến 1440 px, toolbar gọn hơn. Còn câu hỏi trùng trong form ứng tuyển, dashboard Đoàn chưa tối giản (PB-123). |
| Bảo mật và phân quyền | 15% | 7,0 | RBAC 3 phạm vi, phiên thu hồi tức thời, header bảo mật đầy đủ. Ngày 08/12 có 4 tài khoản quản trị hệ thống chưa bật 2FA, chưa kiểm lại. CSP còn `unsafe-inline`. |
| Chất lượng code và kiểm thử | 15% | 9,0 | Toàn bộ cổng kiểm tra xanh, có test tranh chấp, migration và phân quyền. Vài tệp i18n vượt 400 dòng (là dữ liệu, không phải logic). |
| Vận hành và triển khai | 10% | 7,0 | CI/CD tự deploy lên prod02, có kiểm tra health. WebSocket realtime lỗi ngày 08/12, chưa xác minh đã sửa. AI, Telegram, Facebook chưa cấu hình trên production. |
| Tài liệu | 10% | 6,5 | ADR và skill cho agent tốt. Bảng API trong README thiếu nhiều endpoint, ERD thiếu bảng từ V46, số liệu baseline cũ ghi sai (ví dụ "375 test" trong khi thực tế đã hơn 800). |
| **Tổng có trọng số** | 100% | **7,8 / 10** | |

## 3. Điểm theo service

| Nhóm service (controller) | Điểm | Ghi chú |
|---|---|---|
| Xác thực, tài khoản (Auth, User, UserAvatar) | 8 | Google Sign-In, OTP qua mail, phiên JDBC. 2FA chưa bắt buộc cho quản trị. |
| Phân quyền (Role, Permission, Audit) | 9 | View `effective_user_permissions`, có test tự động kiểm tra annotation, audit log ghi IP thật. |
| CLB, thành viên, ban (Club, ClubPage, Membership, Department, DepartmentMember, ClubActivityType) | 8,5 | Đủ luồng. Import thành viên CSV có từ V84. |
| Tuyển thành viên (ClubApplication, ClubInvitation) | 7,5 | Lời mời qua mail, CSV, QR; phỏng vấn theo đợt. Form ứng tuyển còn câu hỏi trùng. |
| Sự kiện (Event, EventCoHost, EventsTimeline, EventCertificate, CertificateShareLink, TrainingPointReport) | 8,5 | Hàng đợi duyệt Đoàn, kiểm tra trùng lịch, điểm danh QR/CSV, chứng nhận. Sự kiện đã qua chưa tự kết thúc. |
| Nhiệm vụ (Task) | 7,5 | Kanban, huỷ task quá hạn. Production ngày 08/12 còn 12 task quá hạn chưa xử lý (vấn đề dữ liệu). |
| Chỉ đạo, tài liệu (Directive, Document) | 8 | Luồng chỉ đạo Đoàn và CLB có bằng chứng QA. |
| Tài chính, hội phí, bình chọn (ClubFinance, ClubDues, ClubPoll) | 8 | Có duyệt giao dịch, ảnh biên lai (V84). |
| Chat, realtime (Chat, ChatMedia, ChatWs) | 8 | Có cờ bật tắt chat (V83). Ngày 24/12 đã xác minh WebSocket trên prod02 chạy tốt: nhận `CONNECTED`, giữ kết nối 50 giây với heartbeat đều. |
| Thông báo, mail (Notification, ClubMail, SystemMail) | 7,5 | SMTP đã cấu hình. Thông báo tức thời phụ thuộc WebSocket. |
| Hỗ trợ (SupportTicket) | 8 | Có ảnh chụp màn hình (V83). |
| Thống kê, dashboard (Statistics) | 6,5 | Số liệu giữa các thẻ lệch nhau (100% với 56%; 12/13 CLB). |
| Tích hợp ngoài (ClubFacebook, TelegramWebhook, AI) | 5 | Code có, production chưa cấu hình secret; Facebook chờ Meta duyệt. |
| Cài đặt hệ thống, tài liệu API (SystemSettings, ApiCatalog, ApiDocs, PublicI18n) | 8,5 | API cài đặt không lộ secret. I18n VI/EN/JA. |

## 4. Việc nên làm để lên 8,5 trở lên

1. ~~Xác minh WebSocket trên prod02~~: đã chạy tốt từ khi chuyển sang prod02 (24/12).
2. Bắt buộc 2FA cho quản trị hệ thống, rút quyền tài khoản sinh viên không cần.
3. ~~Sửa số liệu dashboard~~ (đã sửa 24/12, chưa deploy). Tự kết thúc sự kiện đã qua, bắt hạn đăng ký sớm hơn giờ bắt đầu.
4. Bỏ câu hỏi trùng trong form ứng tuyển.
5. Cấu hình AI và Telegram trên production.
6. Cập nhật README API, ERD và số liệu trong `docs/baseline/`.
