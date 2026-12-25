# Phản hồi Phiếu góp ý Đoàn Thanh niên VJU (07/12/2026)

- **Ngày tiếp nhận & phản hồi:** 07/12/2026
- **Nguồn góp ý:** Chị Hương (Đoàn trường) & Lê Văn Thái An (Trưởng Ban Sự kiện — Đoàn Thanh niên VJU)
- **Tệp gốc đối chiếu:** [Phieu-Gop-Y-DTN-2026-12-07.docx](file:///Volumes/D/club_vju/docs/feedback/Phieu-Gop-Y-DTN-2026-12-07.docx)
- **Đồng bộ Google Drive:** `Nhóm 3 / Sprint 4 / Meeting Minutes & Scrum Logs / Báo cáo tiếp nhận & Phản hồi Góp ý Đoàn Thanh niên (07-12-2026).docx`

## 1. Phân loại tiếp nhận vào Product Backlog Sprint 4 & Giai đoạn 2

| Mã PBI / Bug | Mức ưu tiên | Phạm vi | Trạng thái (`08/12/2026`) | Nội dung đồng bộ |
| :--- | :---: | :---: | :---: | :--- |
| **`PB-122`** | P0 | **Sprint 4** | **Hoàn thành & Đã kiểm thử E2E** | Tách biệt phân cấp Đoàn Thanh niên (`DOANVJU`) nằm trên 12 CLB trực thuộc (`/home`, `/clubs`, `/management?tab=clubs`, `/dashboard`); loại trừ `DOANVJU` khỏi danh sách & biểu đồ xếp hạng so sánh 12 CLB. |
| **`PB-123`** | P0 | **Sprint 4** | **Hoàn thành & Đã kiểm thử E2E** | Giao diện tối giản theo vai trò cho tài khoản Đoàn Thanh niên: bỏ thanh Tab ngang tích lũy (`WorkspaceTabBar`), hợp nhất thanh điều hướng dọc Icon-Rail, ẩn module kỹ thuật/nội bộ CLB (SMTP/Email, Quỹ CLB, Tuyển quân, Chat & AI) khỏi menu Đoàn (giữ nguyên toàn bộ cho tài khoản CLB), gộp `Loại hoạt động` (`+ Loại`) & `Định mức điểm ĐRL` vào thẳng biểu mẫu tạo sự kiện. |
| **`PB-124`** | P0 | **Sprint 4** | **Hoàn thành & Đã kiểm thử E2E** | Quy trình đề xuất & phê duyệt kế hoạch/sự kiện CLB → Đoàn (`V72`: `DRAFT → PENDING_APPROVAL → OPEN / REVISION_REQUESTED`) kèm ghi chú lý do sửa/từ chối và Widget **"Hàng đợi phê duyệt"** ngay Trang Tổng quan (`/dashboard`). |
| **`PB-125` & `BUG-P4-02`** | P1 | **Sprint 4** | **Hoàn thành & Đã đóng Bug** | Khắc phục lỗi API/phân quyền màn hình **"Thống kê chứng nhận toàn hệ thống"** cho tài khoản `DOANVJU`, bổ sung tải mẫu & nhập danh sách điểm danh `.CSV` (báo cáo từng dòng hợp lệ/lỗi) và chuẩn hóa nút 1 chạm **"Chốt sổ & Phát hành chứng nhận"** kèm mã băm SHA-256. |
| **`PB-126`** | P2 | **Giai đoạn 2** | **Backlog (Giai đoạn 2)** | Quản lý Sổ Đoàn viên trực thuộc (Khóa/Chi đoàn), quy đổi Điểm rèn luyện (ĐRL) tự động chuẩn NEU/FTU và 4 không gian làm việc chuyên biệt cho 4 ban Đoàn (BSK, BTT, BVP, BĐN). |
| **`PB-127`** | P1 | **Sprint 4 (UI/UX & QA)** | **Hoàn thành & Đã kiểm thử E2E** | Nâng cấp Kanban dạng **"Chồng bài" (Stacked-Deck)** mở rộng mượt khi hover/focus, chuẩn hóa **Responsive đa màn hình** (`320px iPhone SE` → `390px Mobile` → `768px Tablet` → `1440px Desktop`) không tràn ngang/không chồng nút, phủ Vitest `≥90%`, JaCoCo & bộ kiểm thử Playwright E2E quay video + chụp ảnh tự động. |

## 2. Nội dung phản hồi ngắn gọn gửi Đoàn Thanh niên

> Em cảm ơn Chị Hương và anh Thái An đã góp ý rất sát thực tế ạ! Nhóm em đã rà soát và chốt phương án nâng cấp ngay trong Sprint 4 gồm 4 điểm chính:
> 1. Tách Đoàn Thanh niên thành cấp quản lý riêng phía trên 12 CLB và bỏ khỏi bảng xếp hạng CLB.
> 2. Tinh gọn giao diện riêng cho tài khoản Đoàn (bỏ thanh Tab ngang, ẩn các mục kỹ thuật/nội bộ như SMTP, Quỹ, Tuyển quân, Chat khỏi menu Đoàn — vẫn giữ cho tài khoản CLB).
> 3. Bổ sung luồng CLB gửi đề xuất kế hoạch/sự kiện để Đoàn duyệt kèm mục "Hàng chờ duyệt" ngay trang chủ Đoàn.
> 4. Sửa lỗi Thống kê chứng nhận toàn hệ thống và thêm nhập điểm danh `.CSV` cho sự kiện ngoài hệ thống.
>
> Riêng phần quản lý Sổ Đoàn viên trực thuộc (theo Khóa/Chi đoàn), quy đổi ĐRL tự động chuẩn NEU/FTU và 4 không gian riêng cho 4 ban Đoàn xin phép đưa vào Giai đoạn 2 để đảm bảo đúng phạm vi lõi quản lý CLB hiện tại ạ.
