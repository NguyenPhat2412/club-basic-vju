# Đánh giá hệ thống VJU ClubHub — Localhost → Production (08/12/2026)

**Căn cứ đối chiếu:** Drive `Tài liệu đặc tả hệ thống - Sprint 4 (VI)` (TC01–TC22 + Phụ lục Góp ý ĐTN 07/12), `docs/baseline/user-stories-master-and-qa-evidence-2026-12-08.md`, `docs/feedback/Phan-Hoi-DTN-2026-12-07.md`.
**Cách làm:** chạy thử trực tiếp 4 vai trò (Sinh viên, Chủ nhiệm VJUA, Cán bộ Đoàn, Admin) trên localhost; chạy 3 cổng xác minh trong CLAUDE.md; đọc code các luồng nghiệp vụ; sau khi deploy (commit `6f00059`) thì kiểm thử phần công khai trên production (không đăng nhập bằng tài khoản test trên môi trường thật).

## 1. Kết luận nhanh

| Hạng mục | Đánh giá |
| :--- | :--- |
| Mức độ dễ dùng | **Khá.** Validation inline rõ ràng, có trạng thái rỗng, mobile 375px không tràn ngang, menu Đoàn đã gọn. Điểm trừ: số liệu dashboard mâu thuẫn nhau, form ứng tuyển hỏi trùng, modal đăng nhập chậm 3–5 giây. |
| Logic nghiệp vụ | **Có 3 lỗ hổng nghiêm trọng** ở luồng duyệt sự kiện / ĐRL / chứng nhận (mục 3). |
| Khớp với tài liệu Drive | **Khớp phần lớn về tính năng** (TC01–TC22, PB-122/123/125). **Không khớp về số liệu chất lượng và trạng thái triển khai** (mục 4). |
| Production | Đã nhận bản mới sau commit `6f00059` (catalog 269 operation, có các endpoint V72). Trước đó production **bị kẹt từ khoảng 01/12** vì CI backend đỏ chặn deploy. |

## 2. Cổng chất lượng — thực tế so với hồ sơ

| Cổng | Hồ sơ 08/12 ghi | Thực tế khi kiểm (trước khi sửa) | Sau khi sửa (`6f00059`) |
| :--- | :--- | :--- | :--- |
| OpenAPI contract | 16/16 | **13/16** — Polls/Finance viết cứng route, 14 operation thiếu trong OpenAPI | 16/16 |
| Frontend lint | Đạt | **1 lỗi** `react-hooks/purity` (EventsGanttView) | 0 lỗi (còn 4 cảnh báo) |
| Frontend unit | 177/177 | 177/177 | 177/177 |
| Backend | "375/375 PASS" | **816 test, 12 fail + 1 error** (12 lỗi có sẵn trên `HEAD` sạch) | 816/816 |
| CI → Deploy production | — | Đỏ từ ~01/12 → mọi lần push đều **không deploy** | Xanh, đã deploy |

Nguyên nhân các lỗi backend có sẵn: V65 bỏ FK của bảng audit nên bước dọn DB trong test không còn xoá log (7 test); V68 cấp thêm `finance.view/poll.*` cho `CLUB_MEMBER` (3 test); V65 cho phép xoá CLB mà vẫn giữ lịch sử (1 test); 8 cột FK thiếu index (đã thêm `V73`).

## 3. Lỗi logic nghiệp vụ (chưa sửa — cần quyết định)

1. **CLB tự duyệt, vô hiệu hoá luồng duyệt Đoàn (PB-124).** Form tạo sự kiện cho chọn thẳng "Đang mở đăng ký" và đó là **mặc định**; backend cho `PENDING_APPROVAL/REVISION_REQUESTED → OPEN_REGISTRATION` qua API cập nhật thông thường chỉ với quyền `event.update` của CLB (`EventServiceImpl.java:103-108`, `:260`).
2. **Phát chứng nhận ĐRL cho sự kiện chưa diễn ra.** Điểm danh tay có chặn `EVENT_NOT_STARTED` (`EventServiceImpl.java:908`), nhưng **nhập CSV** (`EventAttendanceCsvImportServiceImpl.java:68`) và **Chốt sổ & phát hành** (`EventAttendanceLockServiceImpl.java:64`) chỉ kiểm tra trạng thái. Đã thấy thực tế: sinh viên nhận chứng nhận cho sự kiện 22/12 và 26/12 ngay từ 07–08/12.
3. **CLB tự đặt điểm ĐRL tới 100/sự kiện** (`CreateEventRequest`: `@DecimalMax("100.0")`), form không chặn phía client (nhập 999 vẫn gửi). Kết hợp lỗi (1) → CLB có thể tự cấp ĐRL tuỳ ý.

Lỗi logic nhỏ hơn:
- Sự kiện đã qua 6–22 ngày vẫn ở `CLOSED_REGISTRATION` ("Đã đóng đăng ký") thay vì "Đã kết thúc" — V71 chỉ đóng đăng ký, không tự hoàn thành.
- Hạn đăng ký được phép **bằng** giờ bắt đầu (đặc tả TC05 yêu cầu `<`); có ở cả dữ liệu production ("Tuyển thành viên" 02/12).
- Dashboard Sinh viên: "Tỷ lệ có mặt 100%" nhưng chú thích "Có mặt 56%"; "CLB đang quản lý 1 · 0 CLB tham gia"; hiện "Hiệu suất theo Ban" (dữ liệu nội bộ quản lý).
- Số CLB không thống nhất: "13+", "12+", "12", "Câu lạc bộ (13)" trên các màn khác nhau.
- Thông báo lặp chữ "CLB CLB Nghệ thuật…"; thông báo "chờ duyệt" trùng 2 lần và vẫn còn sau khi đã duyệt.

## 4. Đối chiếu với tài liệu Drive

| Nội dung tài liệu | Thực tế |
| :--- | :--- |
| TC01 tìm kiếm CLB, trạng thái rỗng | Đạt |
| TC02 nộp đơn, validation, NV2 ≠ NV1 | Đạt. Nhưng **câu hỏi bị lặp**: "Lý do gia nhập" hỏi 2 lần (1 của hệ thống + 1 của CLB), "Thời gian sinh hoạt" 2 lần (một cái tuỳ chọn, một cái bắt buộc), "Kỹ năng/kinh nghiệm" 2 lần. Khoa/Khoá không tự điền từ hồ sơ. |
| TC05 validation thời gian sự kiện | Đạt (kết thúc > bắt đầu, hạn ≤ bắt đầu) |
| TC11 đăng nhập, thông báo lỗi chung | Đạt. Nút Google Sign-In không hiện trên localhost (để lại khoảng trống). |
| TC18 audit log | Đạt (phân trang, IP, 304 bản ghi) |
| PB-122 Đoàn tách khỏi 12 CLB | Đạt (`/clubs`, biểu đồ loại DOANVJU) |
| PB-123 giao diện Đoàn tối giản | **Đạt một phần**: menu còn 5 mục; nhưng dashboard Đoàn vẫn có "Duyệt đơn tuyển quân", "Đơn ứng tuyển CLB… Khám phá CLB" (CTA cho sinh viên); trang Sự kiện của Đoàn trống, không có chế độ xem sự kiện 12 CLB ngoài widget. |
| PB-124 luồng duyệt | Có tính năng, nhưng **bị bypass** (mục 3.1) |
| BUG-P4-02 thống kê chứng nhận | Đạt |
| "Hoàn thành & Pass E2E" PB-122..125 | Lúc kiểm, toàn bộ mã **chưa commit** (95 tệp) → production chưa có. Đã commit/deploy ở `6f00059`. |
| Số liệu trong tài liệu | Không thống nhất: V1–V71 (đặc tả) vs V72 (code) vs V1..V29 (CLAUDE.md); 255 vs 156 API; 162 / 169 / 170 PBI; README API ghi "189 Endpoints" nhưng catalog có 269. |

## 5. Production — trước và sau deploy

- **Trước:** bản cũ (header khác, chưa có V72). Không có sự kiện nào đang mở; dữ liệu là dữ liệu mẫu ("Sinh hoạt định kỳ & Điểm danh…").
- **Sau `6f00059`:** catalog 269 operation; header mới; `/clubs`, `/events`, `/verify/<mã sai>` hoạt động; mobile 375px không tràn ngang.
- Tốt: HSTS, CSP, `nosniff`, `X-Frame-Options`; Swagger/OpenAPI đã đóng; actuator yêu cầu xác thực.
- Còn: mỗi lần tải trang công khai có lỗi console 401 (gọi `/auth/me` khi chưa đăng nhập). Hồ sơ ghi "0 console errors".
- Chưa kiểm trên production: các luồng cần đăng nhập (duyệt sự kiện, CSV, chứng nhận) — cần tài khoản thật do bạn đăng nhập.

## 6. Việc cần làm trước buổi nghiệm thu

1. Sửa 3 lỗi logic ở mục 3 (bắt buộc đi qua hàng đợi duyệt với sự kiện CLB; chặn CSV/chốt sổ trước giờ bắt đầu; Đoàn mới được đặt/duyệt điểm ĐRL).
2. Gộp các câu hỏi trùng trong form ứng tuyển; tự điền Khoa/Khoá từ hồ sơ.
3. Thống nhất số liệu dashboard (số CLB, tỷ lệ có mặt) và tự chuyển sự kiện đã qua sang "Đã kết thúc".
4. Xoá các sự kiện test "QA Live E2E…" khỏi DB local trước khi quay video/minh chứng.
5. Cập nhật lại số liệu trong tài liệu Drive cho khớp kết quả đo thực tế ở mục 2.

## 7. Kiểm tra production bằng tài khoản Admin (chỉ đọc, sau khi deploy `6f00059`)

Người dùng tự đăng nhập; tôi chỉ xem, không tạo/sửa/xoá dữ liệu thật.

| Mức | Phát hiện | Chi tiết |
| :---: | :--- | :--- |
| **Cao** | WebSocket realtime hỏng | `wss://vju-club.all1.vn/api/v1/ws` lỗi 1006 liên tục (70 lỗi console trong một phiên). Phiên hợp lệ tới được handler ("Can Upgrade only to WebSocket"), nginx đã có `Upgrade/Connection` → cần xem log backend trên VPS (nghi `CORS_ALLOWED_ORIGINS`/`FRONTEND_HOST` hoặc Cloudflare). Hệ quả: chat CLB, khung chat nổi, thông báo tức thời (TC17, TC22) không realtime. |
| **Cao** | 4 tài khoản Quản trị hệ thống, **không ai bật 2FA** | Gồm cả một tài khoản sinh viên (`24110255 VJU`). Đặc tả mục 1.3/5.1 yêu cầu 2FA OTP cho quản trị. Nên rút quyền thừa và bật 2FA. |
| Trung bình | Tích hợp chưa cấu hình | `aiApiKeyConfigured=false` (tóm tắt chat AI – TC17), `telegramBotTokenConfigured=false` (cảnh báo Telegram – TC22), `facebookAppSecretConfigured=false` (đồng bộ Fanpage – PB-96). SMTP đã cấu hình. |
| Trung bình | Tên người dùng từ Google kém chất lượng | `23110211 “‪Phùng Xuân Phúc‬” VJU` chứa ký tự điều khiển hướng chữ Unicode và dấu ngoặc; nhiều tài khoản chỉ là `25117014 VJU`. Nên làm sạch tên khi đăng nhập Google lần đầu hoặc yêu cầu nhập họ tên. |
| Thấp | Tên hiển thị "Local Administrator" trên production | Tài khoản bootstrap mang tên môi trường local. |
| Thấp | Admin mặc định ở ngữ cảnh DOANVJU | Trang Sự kiện của Admin chỉ thấy 1 sự kiện của Đoàn. |
| Thấp | Dữ liệu vận hành mỏng | 0 sự kiện sắp diễn ra; tỷ lệ có mặt 13% (7/8 lượt đăng ký chưa điểm danh); 12 task "Phê duyệt kế hoạch…" quá hạn từ 13/11 vẫn IN_PROGRESS; sự kiện "Tuyển thành viên" đã qua vẫn `CLOSED_REGISTRATION`, hạn đăng ký = giờ bắt đầu. |
| Đạt | Bảo mật cài đặt | API cài đặt chỉ trả cờ `...Configured`, không lộ mật khẩu/token. Audit log ghi IP thật (không còn `::1`), 555 bản ghi, 11/100 đăng nhập lỗi gần đây. |
| Đạt | Hàng đợi duyệt V72 | `/events/approval-queue` hoạt động trên production (0 sự kiện chờ). |
