# Hồ sơ Cập nhật Toàn bộ User Stories & Báo cáo Kiểm thử E2E Trực tiếp Đa màn hình — VJU ClubHub (08/12/2026)

- **Dự án:** Hệ thống Quản lý Câu lạc bộ Sinh viên Trường Đại học Việt Nhật (`VJU ClubHub` / `club-basic-vju`)
- **Nhóm thực hiện:** Nhóm 3 — Học phần Đảm bảo Chất lượng Phần mềm (`CSE3077`)
- **Ngày thực hiện & nghiệm thu live:** `08/12/2026`
- **Môi trường kiểm thử trực tiếp:** Localhost Full-Stack (`Frontend Next.js 16 http://localhost:3001` + `Backend Spring Boot 4 http://localhost:8080` + `PostgreSQL 16 Flyway V1..V72`)
- **Kho lưu trữ minh chứng đồng bộ:** Google Drive `Đảm bảo chất lượng phần mềm - Nhóm 3 / Nhóm 3 / Sprint 4 / QA Evidence & User Stories Live Test (08-12-2026)`

---

## 1. Tổng hợp Chỉ số Chất lượng & Độ bao phủ (Quality Gates — 08/12/2026)

| Tầng kiểm định | Công cụ / Phạm vi | Kết quả thực tế | Trạng thái |
| :--- | :--- | :--- | :---: |
| **Backend Unit & Service Tests + JaCoCo** | `./mvnw test jacoco:report` (`622` classes, `V72` + `EventApprovalAndCsvImportTest`) | **375 / 375 PASS** (`0 Failures, 0 Errors`, `target/site/jacoco/jacoco.xml`) | **ĐẠT** |
| **Frontend Unit & Guardrail Tests** | `npm test` (`node --test`, `<400 LOC`, `60/30/10`, `i18n VI/EN/JA`) | **177 / 177 PASS** (`0 Failures`) | **ĐẠT** |
| **Frontend Coverage Gate (≥ 90%)** | `pnpm run test:coverage` (`Vitest 5.1.2 + @vitest/coverage-v8`) | **99.31% Lines · 98.86% Stmts · 97.43% Funcs · 93.82% Branches** | **ĐẠT (≥90%)** |
| **Frontend Static Typecheck** | `npx tsc --noEmit` | **0 Errors** | **ĐẠT** |
| **Live Browser E2E + Responsive Video Suite** | `Playwright 1.65.2 Chromium` (`4` vai trò + `4` viewports `320px..1440px`) | **10/10 PASS** · **66 bước log** · **68 ảnh PNG** · **10 video WebM** · **0 console/page errors** · **0px overflow** | **ĐẠT 100%** |

---

## 2. Trạng thái Cập nhật Toàn bộ Product Backlog & User Stories (`PB-01`..`PB-127`)

| Nhóm User Stories / Sprint | Mã PBI | Tổng PBI | Trạng thái (`08/12/2026`) | Kịch bản E2E Live xác minh |
| :--- | :--- | :---: | :---: | :--- |
| **Sprint 1 — Xác thực, Tài khoản, RBAC 3-Scope & Audit** | `PB-01`..`PB-17`, `PB-37`, `PB-38` | 41 | **Hoàn thành (41/41)** | `US-01`, `US-02`, `US-06` |
| **Sprint 2 — CLB, Phòng ban, Membership & Tuyển quân** | `PB-18`..`PB-20`, `PB-35` | 20 | **Hoàn thành (20/20)** | `US-01`, `US-02`, `US-03` |
| **Sprint 3 — Sự kiện, CTV, Nhiệm vụ, Điểm danh & Thông báo** | `PB-21`..`PB-36`, `PB-49`..`PB-69` | 23 | **Hoàn thành (23/23)** | `US-02`, `US-03`, `US-05`, `US-06` |
| **Sprint 4 (Đợt 1–4) — Portfolio CLB, Facebook Sync, Chat Realtime, Quỹ, Bình chọn, Email SMTP, Support, Kanban** | `PB-70`..`PB-121` | 80 | **Hoàn thành (79/80) · 1 Đang hoàn thiện (`PB-96` phụ thuộc Meta App Review)** | `US-01`, `US-02`, `US-03`, `US-06` |
| **Sprint 4 (Góp ý ĐTN `07/12`) — Phân cấp DOANVJU trên 12 CLB** | **`PB-122`** (`TC-PB-122-01..04`) | 1 | **Hoàn thành & Pass E2E Live** | `US-01`, `US-04`, `US-06` |
| **Sprint 4 (Góp ý ĐTN `07/12`) — Giao diện tối giản vai trò Đoàn & Bỏ Tab ngang** | **`PB-123`** (`TC-PB-123-01..04`) | 1 | **Hoàn thành & Pass E2E Live** | `US-03`, `US-04`, `US-05` |
| **Sprint 4 (Góp ý ĐTN `07/12`) — Luồng Duyệt kế hoạch CLB → Đoàn & Hàng đợi duyệt** | **`PB-124`** (`TC-PB-124-01..04`) | 1 | **Hoàn thành & Pass E2E Live** | `US-04`, `US-05` |
| **Sprint 4 (Góp ý ĐTN `07/12`) — Fix `BUG-P4-02` Thống kê chứng nhận, Import `.CSV`, Nút 1 chạm Chốt sổ & Phát hành** | **`PB-125` & `BUG-P4-02`** (`TC-PB-125-01..04`) | 1 | **Hoàn thành & Đã đóng Bug** | `US-04`, `US-05` |
| **Sprint 4 (UI/UX & QA Polish `08/12`) — Kanban Chồng bài (Stacked-Deck), Icon-Rail hợp nhất & Responsive `320px..1440px`** | **`PB-127`** (bổ sung nâng cấp từ `PB-112`, `PB-119`) | 1 | **Hoàn thành & Pass E2E Live** | `US-03`, `US-07`..`US-10` |
| **Giai đoạn 2 (Deferred theo thống nhất ĐTN `07/12`) — Sổ Đoàn viên Khóa/Chi đoàn, ĐRL tự động & 4 không gian 4 Ban Đoàn** | **`PB-126`** (`TC-PB-126-01..04`) | 1 | **Backlog (Giai đoạn 2)** | Ngoài phạm vi Sprint 4 |

### Tổng kết Product Backlog cập nhật (`08/12/2026`):
- **Sprint Backlog Sprint 1–4:** `168 / 170 PBI` đã hoàn thành (`PB-122`, `PB-123`, `PB-124`, `PB-125`, `PB-127` vừa nghiệm thu live 100%; `PB-96` chờ Meta App Review Live; `PB-126` thuộc Giai đoạn 2).
- **Test Cases (`Kiểm thử & E2E`):** `683 / 688 Pass` (vừa chuyển toàn bộ `16/16` test case `TC-PB-122-01`..`TC-PB-125-04` sang **Pass**; còn `4` TC thuộc `PB-126` GĐ2 và `1` TC `TC-PB-96-02` Meta Live).
- **Nhật ký lỗi (`Nhật ký lỗi`):** **`39 / 39 Đã đóng (100%)`** — đóng dứt điểm `BUG-P4-02` và sửa thêm lỗi live thực tế `ClubManagementView.tsx` giúp tài khoản Cán bộ Đoàn (`DOANVJU`) thấy đầy đủ `12/12` CLB trực thuộc tại `/management?tab=clubs`.

---

## 3. Kết quả 10 Kịch bản Kiểm thử Live Browser E2E & Video Minh chứng

| # | Kịch bản E2E Live | Kết quả | Thời gian | Video `.webm` minh chứng |
| :-: | :--- | :-: | :-: | :--- |
| 1 | US-01 Public Portal, DOANVJU Spotlight, Club Portfolio, Apply & Events Discovery | **PASSED** | 6.23s | `US01_Public_Portal_1440x900.webm` (2.46 MB) |
| 2 | US-02 Student & Member Journey (Profile, Attendance History, Schedule, Notifications, Support) | **PASSED** | 10.64s | `US02_Student_Journey_1440x900.webm` (3.51 MB) |
| 3 | US-03 Club President (VJUA) Full Operations & Stacked-Deck Kanban Hover | **PASSED** | 13.4s | `US03_Club_President_Ops_1440x900.webm` (4.02 MB) |
| 4 | US-04 Youth Union Officer (DOANVJU) Minimal Role View, Hierarchy & Cert Stats Fix | **PASSED** | 7.43s | `US04_Youth_Union_Role_1440x900.webm` (2.11 MB) |
| 5 | US-05 E2E Event Approval (Submit -> Revision -> Resubmit -> Approve), CSV Import, 1-Click Lock+Cert & QR Verify | **PASSED** | 26.64s | `US05_Approval_CSV_Cert_E2E_1440x900.webm` (7.47 MB) |
| 6 | US-06 System Admin Governance (Dashboard, Users, Roles, Audit Logs, Settings, Support Admin) | **PASSED** | 10.62s | `US06_Admin_Governance_1440x900.webm` (3.42 MB) |
| 7 | US07_Responsive_Desktop (1440x900) — All Core Screens, Overflow=0, Icon-Rail & Kanban | **PASSED** | 8.98s | `US07_Responsive_Desktop_1440x900.webm` (2.65 MB) |
| 8 | US08_Responsive_Tablet (768x1024) — All Core Screens, Overflow=0, Icon-Rail & Kanban | **PASSED** | 8.65s | `US08_Responsive_Tablet_768x1024.webm` (1.84 MB) |
| 9 | US09_Responsive_Mobile (390x844) — All Core Screens, Overflow=0, Icon-Rail & Kanban | **PASSED** | 9.1s | `US09_Responsive_Mobile_390x844.webm` (1.04 MB) |
| 10 | US10_Responsive_iPhoneSE (320x667) — All Core Screens, Overflow=0, Icon-Rail & Kanban | **PASSED** | 8.98s | `US10_Responsive_iPhoneSE_320x667.webm` (0.92 MB) |

---

## 4. Ma trận Kiểm chứng Responsive Đa Màn hình (`1440×900` → `768×1024` → `390×844` → `320×667`)

| Viewport | Thiết bị đại diện | Màn hình kiểm thử | Tràn ngang (`scrollWidth - innerWidth`) | Kiểm tra đặc thù | Kết quả |
| :--- | :--- | :--- | :---: | :--- | :---: |
| **`1440×900`** | Desktop chuẩn | `/home`, `/dashboard`, `/management?tab=clubs`, `events`, `tasks` (Kanban) | `0px` | Icon-Rail cố định `52px`, 0 Tab ngang, Kanban Chồng bài | **PASS** |
| **`768×1024`** | Tablet (iPad dọc) | `/home`, `/dashboard`, `/management?tab=clubs`, `events`, `tasks` (Kanban) | `0px` | Thanh tìm kiếm `width ≥ 165px` không bị bóp nghẹt, bảng cuộn ngang gọn | **PASS** |
| **`390×844`** | Mobile chuẩn (iPhone 14) | `/home`, `/dashboard`, `clubs`, `events`, `tasks` + Icon-Rail Drawer | `0px` | Ngăn kéo 2 cột Icon-Rail (`Mở menu` → chuyển nhóm `Hệ thống` → `Esc`) | **PASS** |
| **`320×667`** | Mobile siêu hẹp (iPhone SE) | `/home`, `/dashboard`, `clubs`, `events`, `tasks` + Icon-Rail Drawer | `0px` | Topbar `menuBox` & `unitBox` tách biệt (`gap ≥ 2px`), mép phải nút `≤ 320px`, 0 che khuất | **PASS** |

---

## 5. Nhật ký Thực thi Từng Bước Live Browser (`66` bước · `68` ảnh chụp)

| # | Thời điểm (UTC) | Kịch bản | Viewport | Đường dẫn | Overflow | Console Err | Ảnh chụp minh chứng | Mô tả kiểm chứng |
| :-: | :--- | :--- | :-: | :--- | :-: | :-: | :--- | :--- |
| 1 | `17:19:02` | `US01_Public_Portal` | `1440x900` | `/home` | `0px` | `0` | `US01_Public_Portal_1440x900_01_01_home_hero.png` | Trang chủ /home Hero Spotlight & Quick Actions |
| 2 | `17:19:02` | `US01_Public_Portal` | `1440x900` | `/home` | `0px` | `0` | `US01_Public_Portal_1440x900_02_02_home_youth_union_and_clubs.png` | Khối Đoàn Thanh niên nổi bật trên 12 CLB trực thuộc |
| 3 | `17:19:04` | `US01_Public_Portal` | `1440x900` | `/clubs` | `0px` | `0` | `US01_Public_Portal_1440x900_03_03_public_clubs_directory.png` | Danh mục CLB công khai tách riêng Đoàn TN & 12 CLB (PB-122 AC02) |
| 4 | `17:19:05` | `US01_Public_Portal` | `1440x900` | `/clubs/252cb62e-99dc-4b72-b65c-e5c5d95052bc` | `0px` | `0` | `US01_Public_Portal_1440x900_04_04_club_portfolio_page.png` | Trang Portfolio CLB công khai (PB-89, PB-107) |
| 5 | `17:19:06` | `US01_Public_Portal` | `1440x900` | `/events` | `0px` | `0` | `US01_Public_Portal_1440x900_05_05_public_events_portal.png` | Cổng Sự kiện & CTV công khai (PB-21, PB-87) |
| 6 | `17:19:09` | `US02_Student_Journey` | `1440x900` | `/dashboard` | `0px` | `0` | `US02_Student_Journey_1440x900_01_01_student_post_login.png` | Sinh viên student@vju.club đăng nhập thành công |
| 7 | `17:19:10` | `US02_Student_Journey` | `1440x900` | `/profile` | `0px` | `0` | `US02_Student_Journey_1440x900_02_02_profile.png` | Hồ sơ cá nhân, CLB tham gia, lịch sử điểm danh & E-Certificate (PB-03, PB-86) |
| 8 | `17:19:11` | `US02_Student_Journey` | `1440x900` | `/schedule` | `0px` | `0` | `US02_Student_Journey_1440x900_03_03_schedule.png` | Lịch & Công việc cá nhân (PB-28) |
| 9 | `17:19:12` | `US02_Student_Journey` | `1440x900` | `/events` | `0px` | `0` | `US02_Student_Journey_1440x900_04_04_events.png` | Cổng Sự kiện & Lịch sử tham gia cá nhân (PB-24, PB-32) |
| 10 | `17:19:13` | `US02_Student_Journey` | `1440x900` | `/notifications` | `0px` | `0` | `US02_Student_Journey_1440x900_05_05_notifications.png` | Hộp thư thông báo In-App (PB-33) |
| 11 | `17:19:15` | `US02_Student_Journey` | `1440x900` | `/applications` | `0px` | `0` | `US02_Student_Journey_1440x900_06_06_applications.png` | Đơn ứng tuyển CLB của sinh viên (PB-18) |
| 12 | `17:19:16` | `US02_Student_Journey` | `1440x900` | `/memberships` | `0px` | `0` | `US02_Student_Journey_1440x900_07_07_memberships.png` | Tư cách thành viên CLB (PB-11) |
| 13 | `17:19:17` | `US02_Student_Journey` | `1440x900` | `/support` | `0px` | `0` | `US02_Student_Journey_1440x900_08_08_support.png` | Kênh hỗ trợ & phiếu báo lỗi (PB-109) |
| 14 | `17:19:21` | `US03_Club_President_Ops` | `1440x900` | `/management?tab=tasks` | `0px` | `0` | `US03_Club_President_Ops_1440x900_01_01_kanban_stacked_collapsed.png` | Kanban Chồng bài (Stacked-Deck) trạng thái thu gọn (PB-112, PB-127) |
| 15 | `17:19:21` | `US03_Club_President_Ops` | `1440x900` | `/management?tab=tasks` | `0px` | `0` | `US03_Club_President_Ops_1440x900_02_02_kanban_stacked_hovered.png` | Kanban Chồng bài bung mượt toàn bộ nội dung khi hover |
| 16 | `17:19:23` | `US03_Club_President_Ops` | `1440x900` | `/management?tab=members` | `0px` | `0` | `US03_Club_President_Ops_1440x900_03_03_members.png` | Quản lý thành viên & chức danh CLB (PB-10, PB-118) |
| 17 | `17:19:24` | `US03_Club_President_Ops` | `1440x900` | `/management?tab=departments` | `0px` | `0` | `US03_Club_President_Ops_1440x900_04_04_departments.png` | Cơ cấu phòng ban CLB (PB-08) |
| 18 | `17:19:25` | `US03_Club_President_Ops` | `1440x900` | `/management?tab=applications` | `0px` | `0` | `US03_Club_President_Ops_1440x900_05_05_applications.png` | Kanban Tuyển quân & Phỏng vấn (PB-18, PB-113, PB-118) |
| 19 | `17:19:26` | `US03_Club_President_Ops` | `1440x900` | `/management?tab=finance` | `0px` | `0` | `US03_Club_President_Ops_1440x900_06_06_finance.png` | Quỹ CLB & Thu chi minh bạch (PB-116, PB-123 AC03) |
| 20 | `17:19:27` | `US03_Club_President_Ops` | `1440x900` | `/management?tab=polls` | `0px` | `0` | `US03_Club_President_Ops_1440x900_07_07_polls.png` | Bình chọn nội bộ CLB (PB-116) |
| 21 | `17:19:28` | `US03_Club_President_Ops` | `1440x900` | `/management?tab=documents` | `0px` | `0` | `US03_Club_President_Ops_1440x900_08_08_documents.png` | Kho tài liệu CLB 3 tầng (PB-62, PB-77) |
| 22 | `17:19:29` | `US03_Club_President_Ops` | `1440x900` | `/management?tab=chat` | `0px` | `0` | `US03_Club_President_Ops_1440x900_09_09_chat.png` | Kênh Chat Realtime STOMP CLB (PB-63, PB-123 AC03) |
| 23 | `17:19:30` | `US03_Club_President_Ops` | `1440x900` | `/management?tab=settings` | `0px` | `0` | `US03_Club_President_Ops_1440x900_10_10_settings.png` | Cài đặt Trang CLB & SMTP riêng (PB-107, PB-117) |
| 24 | `17:19:34` | `US04_Youth_Union_Role` | `1440x900` | `/dashboard` | `0px` | `0` | `US04_Youth_Union_Role_1440x900_01_01_doanvju_dashboard.png` | Dashboard Đoàn TN: không Tab ngang, có Hàng đợi duyệt & Thống kê chứng nhận (PB-122, PB-123, BUG-P4-02) |
| 25 | `17:19:35` | `US04_Youth_Union_Role` | `1440x900` | `/management?tab=clubs` | `0px` | `0` | `US04_Youth_Union_Role_1440x900_02_02_doanvju_hierarchy_12_clubs.png` | Phân cấp DOANVJU nằm trên đúng 12 CLB trực thuộc (PB-122) |
| 26 | `17:19:37` | `US04_Youth_Union_Role` | `1440x900` | `/management?tab=events` | `0px` | `0` | `US04_Youth_Union_Role_1440x900_03_03_doanvju_events_workspace.png` | Không gian Sự kiện Đoàn chỉ còn 2 phân mục Sự kiện & Chứng nhận (PB-123 AC04) |
| 27 | `17:19:38` | `US04_Youth_Union_Role` | `1440x900` | `/management?tab=events` | `0px` | `0` | `US04_Youth_Union_Role_1440x900_04_04_doanvju_gantt_13_units.png` | Lịch GANTT 13 đơn vị trên tài khoản Đoàn (PB-92) |
| 28 | `17:19:42` | `US05_Approval_CSV_Cert_E2E` | `1440x900` | `/management?tab=events` | `0px` | `0` | `US05_Approval_CSV_Cert_E2E_1440x900_01_01_create_event_modal_inline_type_drl.png` | Biểu mẫu tạo sự kiện kèm + Loại nội tuyến & Định mức +3 ĐRL (PB-123 AC04) |
| 29 | `17:19:47` | `US05_Approval_CSV_Cert_E2E` | `1440x900` | `/management?tab=events` | `0px` | `0` | `US05_Approval_CSV_Cert_E2E_1440x900_02_02_club_submitted_pending_approval.png` | CLB gửi kế hoạch -> Trạng thái Chờ Đoàn duyệt (PB-124 AC02) |
| 30 | `17:19:53` | `US05_Approval_CSV_Cert_E2E` | `1440x900` | `/management?tab=events` | `0px` | `0` | `US05_Approval_CSV_Cert_E2E_1440x900_03_04_club_sees_revision_and_resubmits.png` | CLB nhận lý do Yêu cầu sửa & trình duyệt lại (PB-124) |
| 31 | `17:19:59` | `US05_Approval_CSV_Cert_E2E` | `1440x900` | `/management?tab=events` | `0px` | `0` | `US05_Approval_CSV_Cert_E2E_1440x900_04_06_csv_import_preview.png` | Xem trước & tự nhận diện cột CSV điểm danh (PB-125 AC02) |
| 32 | `17:19:59` | `US05_Approval_CSV_Cert_E2E` | `1440x900` | `/management?tab=events` | `0px` | `0` | `US05_Approval_CSV_Cert_E2E_1440x900_05_07_csv_import_result.png` | Kết quả đồng bộ CSV: 2 sinh viên hợp lệ + 1 dòng lỗi báo rõ nguyên nhân (PB-125 AC04) |
| 33 | `17:20:00` | `US05_Approval_CSV_Cert_E2E` | `1440x900` | `/management?tab=events` | `0px` | `0` | `US05_Approval_CSV_Cert_E2E_1440x900_06_08_sha256_locked_and_certs_issued.png` | Nút 1 chạm Chốt sổ SHA-256 & Phát hành chứng nhận thành công (PB-125 AC03, PB-91) |
| 34 | `17:20:02` | `US05_Approval_CSV_Cert_E2E` | `1440x900` | `/management?tab=certificates` | `0px` | `0` | `US05_Approval_CSV_Cert_E2E_1440x900_07_09_certificates_management_tab.png` | Danh sách chứng nhận điện tử đã phát hành (PB-108) |
| 35 | `17:20:03` | `US05_Approval_CSV_Cert_E2E` | `1440x900` | `/verify/VJU-2026-VJUA-BL5P6R` | `0px` | `0` | `US05_Approval_CSV_Cert_E2E_1440x900_08_10_public_certificate_qr_verify.png` | Trang xác thực chứng nhận điện tử công khai /verify/<code> (PB-108) |
| 36 | `17:20:08` | `US06_Admin_Governance` | `1440x900` | `/dashboard` | `0px` | `0` | `US06_Admin_Governance_1440x900_01_01_admin_dashboard.png` | Tổng quan toàn hệ thống (PB-36, PB-122, PB-124, PB-125) |
| 37 | `17:20:09` | `US06_Admin_Governance` | `1440x900` | `/users` | `0px` | `0` | `US06_Admin_Governance_1440x900_02_02_admin_users.png` | Quản lý tài khoản & Ẩn danh PII (PB-04, PB-38) |
| 38 | `17:20:10` | `US06_Admin_Governance` | `1440x900` | `/roles` | `0px` | `0` | `US06_Admin_Governance_1440x900_03_03_admin_roles.png` | Ma trận RBAC 3 tầng & chức danh (PB-14..PB-17) |
| 39 | `17:20:11` | `US06_Admin_Governance` | `1440x900` | `/audit-logs` | `0px` | `0` | `US06_Admin_Governance_1440x900_04_04_admin_audit_logs.png` | Nhật ký kiểm toán IP/User-Agent (PB-37, PB-91) |
| 40 | `17:20:13` | `US06_Admin_Governance` | `1440x900` | `/settings` | `0px` | `0` | `US06_Admin_Governance_1440x900_05_05_admin_settings.png` | Cấu hình hệ thống, Email SMTP, Facebook, Telegram (PB-95, PB-104, PB-117) |
| 41 | `17:20:14` | `US06_Admin_Governance` | `1440x900` | `/support/admin` | `0px` | `0` | `US06_Admin_Governance_1440x900_06_06_admin_support.png` | Quản trị phiếu hỗ trợ & báo lỗi (PB-109) |
| 42 | `17:20:15` | `US06_Admin_Governance` | `1440x900` | `/documents?tier=system` | `0px` | `0` | `US06_Admin_Governance_1440x900_07_07_admin_system_docs.png` | Kho tài liệu cấp Hệ thống (PB-62) |
| 43 | `17:20:17` | `US07_Responsive_Desktop` | `1440x900` | `/home` | `0px` | `0` | `US07_Responsive_Desktop_1440x900_01_01_home.png` | Responsive /home tại 1440x900 |
| 44 | `17:20:20` | `US07_Responsive_Desktop` | `1440x900` | `/dashboard` | `0px` | `0` | `US07_Responsive_Desktop_1440x900_02_02_dashboard.png` | Responsive /dashboard tại 1440x900 |
| 45 | `17:20:21` | `US07_Responsive_Desktop` | `1440x900` | `/management?tab=clubs` | `0px` | `0` | `US07_Responsive_Desktop_1440x900_03_03_clubs.png` | Responsive /management?tab=clubs tại 1440x900 |
| 46 | `17:20:22` | `US07_Responsive_Desktop` | `1440x900` | `/management?tab=events` | `0px` | `0` | `US07_Responsive_Desktop_1440x900_04_04_events.png` | Responsive /management?tab=events tại 1440x900 |
| 47 | `17:20:24` | `US07_Responsive_Desktop` | `1440x900` | `/management?tab=tasks` | `0px` | `0` | `US07_Responsive_Desktop_1440x900_05_05_tasks_kanban.png` | Responsive /management?tab=tasks tại 1440x900 |
| 48 | `17:20:26` | `US08_Responsive_Tablet` | `768x1024` | `/home` | `0px` | `0` | `US08_Responsive_Tablet_768x1024_01_01_home.png` | Responsive /home tại 768x1024 |
| 49 | `17:20:29` | `US08_Responsive_Tablet` | `768x1024` | `/dashboard` | `0px` | `0` | `US08_Responsive_Tablet_768x1024_02_02_dashboard.png` | Responsive /dashboard tại 768x1024 |
| 50 | `17:20:30` | `US08_Responsive_Tablet` | `768x1024` | `/management?tab=clubs` | `0px` | `0` | `US08_Responsive_Tablet_768x1024_03_03_clubs.png` | Responsive /management?tab=clubs tại 768x1024 |
| 51 | `17:20:31` | `US08_Responsive_Tablet` | `768x1024` | `/management?tab=events` | `0px` | `0` | `US08_Responsive_Tablet_768x1024_04_04_events.png` | Responsive /management?tab=events tại 768x1024 |
| 52 | `17:20:33` | `US08_Responsive_Tablet` | `768x1024` | `/management?tab=tasks` | `0px` | `0` | `US08_Responsive_Tablet_768x1024_05_05_tasks_kanban.png` | Responsive /management?tab=tasks tại 768x1024 |
| 53 | `17:20:35` | `US09_Responsive_Mobile` | `390x844` | `/home` | `0px` | `0` | `US09_Responsive_Mobile_390x844_01_01_home.png` | Responsive /home tại 390x844 |
| 54 | `17:20:37` | `US09_Responsive_Mobile` | `390x844` | `/dashboard` | `0px` | `0` | `US09_Responsive_Mobile_390x844_02_02_dashboard.png` | Responsive /dashboard tại 390x844 |
| 55 | `17:20:38` | `US09_Responsive_Mobile` | `390x844` | `/management?tab=clubs` | `0px` | `0` | `US09_Responsive_Mobile_390x844_03_03_clubs.png` | Responsive /management?tab=clubs tại 390x844 |
| 56 | `17:20:40` | `US09_Responsive_Mobile` | `390x844` | `/management?tab=events` | `0px` | `0` | `US09_Responsive_Mobile_390x844_04_04_events.png` | Responsive /management?tab=events tại 390x844 |
| 57 | `17:20:41` | `US09_Responsive_Mobile` | `390x844` | `/management?tab=tasks` | `0px` | `0` | `US09_Responsive_Mobile_390x844_05_05_tasks_kanban.png` | Responsive /management?tab=tasks tại 390x844 |
| 58 | `17:20:42` | `US09_Responsive_Mobile` | `390x844` | `/management?tab=tasks` | `0px` | `0` | `US09_Responsive_Mobile_390x844_06_06_mobile_icon_rail_drawer.png` | Mobile 2-pane Icon-Rail Drawer mở tại 390x844 |
| 59 | `17:20:42` | `US09_Responsive_Mobile` | `390x844` | `/management?tab=tasks` | `0px` | `0` | `US09_Responsive_Mobile_390x844_07_07_mobile_drawer_system_group.png` | Mobile Drawer chuyển nhóm Hệ thống tại 390x844 |
| 60 | `17:20:44` | `US10_Responsive_iPhoneSE` | `320x667` | `/home` | `0px` | `0` | `US10_Responsive_iPhoneSE_320x667_01_01_home.png` | Responsive /home tại 320x667 |
| 61 | `17:20:46` | `US10_Responsive_iPhoneSE` | `320x667` | `/dashboard` | `0px` | `0` | `US10_Responsive_iPhoneSE_320x667_02_02_dashboard.png` | Responsive /dashboard tại 320x667 |
| 62 | `17:20:48` | `US10_Responsive_iPhoneSE` | `320x667` | `/management?tab=clubs` | `0px` | `0` | `US10_Responsive_iPhoneSE_320x667_03_03_clubs.png` | Responsive /management?tab=clubs tại 320x667 |
| 63 | `17:20:49` | `US10_Responsive_iPhoneSE` | `320x667` | `/management?tab=events` | `0px` | `0` | `US10_Responsive_iPhoneSE_320x667_04_04_events.png` | Responsive /management?tab=events tại 320x667 |
| 64 | `17:20:50` | `US10_Responsive_iPhoneSE` | `320x667` | `/management?tab=tasks` | `0px` | `0` | `US10_Responsive_iPhoneSE_320x667_05_05_tasks_kanban.png` | Responsive /management?tab=tasks tại 320x667 |
| 65 | `17:20:51` | `US10_Responsive_iPhoneSE` | `320x667` | `/management?tab=tasks` | `0px` | `0` | `US10_Responsive_iPhoneSE_320x667_06_06_mobile_icon_rail_drawer.png` | Mobile 2-pane Icon-Rail Drawer mở tại 320x667 |
| 66 | `17:20:51` | `US10_Responsive_iPhoneSE` | `320x667` | `/management?tab=tasks` | `0px` | `0` | `US10_Responsive_iPhoneSE_320x667_07_07_mobile_drawer_system_group.png` | Mobile Drawer chuyển nhóm Hệ thống tại 320x667 |
