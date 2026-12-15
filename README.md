<div align="center">
  <img src="frontend/public/images/vju-logo.png" alt="VJU ClubHub Logo" width="84" />
  <h1>VJU ClubHub</h1>
  <p><strong>Nền tảng vận hành số tập trung cho Đoàn TNCS Hồ Chí Minh &amp; 12 Câu lạc bộ sinh viên Trường Đại học Việt Nhật (VJU — ĐHQGHN)</strong></p>

  <p>
    <a href="https://vju-club.all1.vn"><img src="https://img.shields.io/badge/Production-vju--club.all1.vn-b8031e?style=flat-square" alt="Live Production" /></a>
    <img src="https://img.shields.io/badge/Java_21-Spring_Boot_4-6db33f?style=flat-square" alt="Java 21 · Spring Boot 4" />
    <img src="https://img.shields.io/badge/Next.js_16-React_19_·_TS-111827?style=flat-square" alt="Next.js 16 · React 19" />
    <img src="https://img.shields.io/badge/PostgreSQL_16-Redis_7_·_R2-336791?style=flat-square" alt="PostgreSQL 16 · Redis 7" />
    <img src="https://img.shields.io/badge/Tests-856_BE_%2B_190_FE-16a34a?style=flat-square" alt="856 Backend + 190 Frontend Tests" />
    <img src="https://img.shields.io/badge/i18n-VI_·_EN_·_JA-0f172a?style=flat-square" alt="Vietnamese · English · Japanese" />
  </p>

  <p>
    <a href="https://vju-club.all1.vn"><strong>Trải nghiệm Live</strong></a> ·
    <a href="#giao-diện-thực-tế">Giao diện</a> ·
    <a href="#chạy-nhanh-trên-máy">Chạy nhanh</a> ·
    <a href="docs/api/README.md">API Docs (306 endpoints)</a> ·
    <a href="backend/springboot/README.md">Backend</a> ·
    <a href="frontend/README.md">Frontend</a>
  </p>
</div>

<p align="center">
  <img src="docs/media/vju-clubhub-tour.gif" alt="VJU ClubHub — Live Product Walkthrough" width="100%" />
</p>

---

## Tính năng cốt lõi

- **Hệ sinh thái 12 CLB &amp; Đoàn trường (`DOANVJU`)**: Trang khám phá công khai, hồ sơ tùy biến theo lĩnh vực, tuyển thành viên trực tuyến 2 nguyện vọng, lịch sử tham gia &amp; điều phối ban chuyên môn.
- **Kế hoạch năm học &amp; Chỉ đạo 2 chiều**: Quản lý kế hoạch Đoàn–Hội theo năm học (Import/Export CSV &amp; Google Sheet), ban hành kế hoạch chỉ đạo xuống từng CLB, đồng tổ chức sự kiện và nghiệm thu xếp loại.
- **Sự kiện, Điểm danh QR &amp; Chứng nhận Điểm rèn luyện**: Mở đăng ký thành viên &amp; CTV sự kiện, điểm danh mã QR, cấp chứng nhận điện tử kèm liên kết xác thực công khai và xuất báo cáo minh chứng điểm rèn luyện.
- **Giao việc (Bảng &amp; Kanban) &amp; Quỹ CLB**: Phân công việc theo CLB/Ban/Sự kiện/Việc con, cập nhật tiến độ, nghiệm thu, cảnh báo quá hạn tự động, quản lý thu–chi quỹ và biểu quyết nội bộ.
- **Kho tài liệu 3 tầng &amp; Chat thời gian thực + AI**: Lưu trữ tài liệu phân cấp (`SYSTEM` / `CLUB` / `DEPARTMENT`) trên Local / Cloudflare R2 / Google Drive; nhắn tin STOMP WebSocket kèm ảnh/video, phản hồi nhanh và tóm tắt hội thoại bằng AI.
- **Phân quyền 3 phạm vi &amp; Vận hành an toàn**: RBAC 3 cấp (`GLOBAL` / `CLUB` / `DEPARTMENT`), đăng nhập Google `@st.vju.ac.vn` + 2FA OTP, nhật ký kiểm toán (`Audit Log`), thông báo &amp; điều khiển quản trị 2 chiều qua **Telegram Bot**, hỗ trợ 3 ngôn ngữ **VI / EN / JA**.

---

## Giao diện thực tế

<table>
  <tr>
    <td width="50%">
      <img src="docs/media/home-hero.png" alt="Trang chủ VJU ClubHub" />
      <p align="center"><sub><b>Trang chủ công khai</b> — Nhận diện Đỏ Seigaiha VJU &amp; tra cứu chứng nhận</sub></p>
    </td>
    <td width="50%">
      <img src="docs/media/dashboard.png" alt="Bảng điều khiển trung tâm" />
      <p align="center"><sub><b>Bảng điều khiển trung tâm</b> — Chỉ số tổng quan, thông báo &amp; hàng đợi duyệt</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/media/clubs-management.png" alt="Danh sách và Quản lý CLB" />
      <p align="center"><sub><b>Điều phối 12 CLB &amp; Đoàn TNCS HCM VJU</b> — Lối tắt nhanh theo từng đơn vị</sub></p>
    </td>
    <td width="50%">
      <img src="docs/media/events-portal.png" alt="Cổng Sự kiện và điểm danh QR" />
      <p align="center"><sub><b>Cổng Sự kiện &amp; Điểm danh QR</b> — Lọc đa chiều theo đơn vị, loại hình &amp; CTV</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/media/annual-plan.png" alt="Kế hoạch năm học Đoàn - Hội" />
      <p align="center"><sub><b>Kế hoạch năm học 2026–2027</b> — Nhập từ Google Sheet/CSV &amp; theo dõi tiến độ</sub></p>
    </td>
    <td width="50%" align="center">
      <img src="docs/media/mobile-responsive.png" alt="Giao diện Mobile Responsive" width="215" />
      <p align="center"><sub><b>Mobile Responsive</b> — Menu điều hướng gọn gàng cho điện thoại</sub></p>
    </td>
  </tr>
</table>

---

## Công nghệ &amp; Quy mô

| Lớp | Công nghệ &amp; Thông số hiện tại |
|---|---|
| **Backend** | Java 21, Spring Boot 4.1.1, Spring Security, WebSocket STOMP, MapStruct, Flyway (`V1..V82`), OpenAPI 3.1 (`306` endpoints) |
| **Frontend** | Next.js 16 (Turbopack), React 19, TypeScript, TanStack Query 5, Tailwind CSS 4, đa ngôn ngữ `VI / EN / JA` |
| **Dữ liệu &amp; Tải cao** | PostgreSQL 16 (tối ưu cho 3.000–10.000+ sinh viên), Redis 7 (Session + Cache + WebSocket Pub/Sub), Cloudflare R2 / Google Drive |
| **Kiểm thử** | `856` JUnit 5 / Testcontainers tests (Backend) · `190` unit tests (Frontend) · Python OpenAPI contract checks |
| **Hạ tầng &amp; CI/CD** | Docker Compose, Nginx TLS, GitHub Actions CI/CD (Staging &amp; Production), sao lưu tự động &amp; Telegram ChatOps |

---

## Chạy nhanh trên máy

> Yêu cầu: **JDK 21**, **Docker**, **Node.js 20+** và **pnpm**.

```bash
# 1. Khởi động PostgreSQL
docker compose up -d postgres

# 2. Tạo cấu hình local & chạy Backend (http://localhost:8080)
cp backend/springboot/.env.local.example backend/springboot/.env.local
cd backend/springboot && ./mvnw spring-boot:run -Dspring-boot.run.profiles=local

# 3. Chạy Frontend (http://localhost:3000)
cd frontend && pnpm install && pnpm dev
```

- **Tài khoản Admin local mặc định**: `admin123@gmail.com` / `Admin123@`
- **Swagger UI**: `http://localhost:8080/swagger-ui.html`

---

## Tài liệu kỹ thuật chi tiết

| Chủ đề | Liên kết |
|---|---|
| Hướng dẫn cài đặt, biến môi trường, RBAC &amp; R2 (Backend) | [backend/springboot/README.md](backend/springboot/README.md) |
| Kiến trúc giao diện, quy ước &amp; kiểm thử (Frontend) | [frontend/README.md](frontend/README.md) |
| Hợp đồng OpenAPI 3.1 &amp; Postman Suite (`306` endpoints) | [docs/api/README.md](docs/api/README.md) |
| Kiến trúc tổng thể &amp; Sơ đồ ERD PostgreSQL 16 | [docs/archi/README.md](docs/archi/README.md) · [docs/erd/README.md](docs/erd/README.md) |
| Cơ sở dữ liệu, Flyway Migrations &amp; ADR | [docs/database/README.md](docs/database/README.md) · [docs/decisions/README.md](docs/decisions/README.md) |
| Triển khai Production/Staging &amp; Sao lưu VPS | [docs/deploy/README.md](docs/deploy/README.md) |
