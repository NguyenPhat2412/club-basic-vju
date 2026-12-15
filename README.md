<div align="center">
  <img src="frontend/public/images/vju-logo.png" alt="VJU ClubHub Logo" width="72" />
  <h1>VJU ClubHub — Staging &amp; Pre-Release QA</h1>
  <p><strong>Nhánh tiền phát hành (<code>stagging</code>) dùng để tích hợp, kiểm thử thực tế và nghiệm thu trước khi đẩy lên Production (<code>main</code>)</strong></p>

  <p>
    <a href="https://staging.vju-club.all1.vn"><img src="https://img.shields.io/badge/Staging-staging.vju--club.all1.vn-d97706?style=flat-square" alt="Staging Environment" /></a>
    <a href="https://vju-club.all1.vn"><img src="https://img.shields.io/badge/Production-vju--club.all1.vn-b8031e?style=flat-square" alt="Production Environment" /></a>
    <img src="https://img.shields.io/badge/Workflow-deploy--stagging.yml-2563eb?style=flat-square" alt="Deploy Stagging CI" />
  </p>
</div>

---

## Vai trò của nhánh `stagging`

Nhánh `stagging` là môi trường **tiền phát hành tách biệt hoàn toàn với Production**, dùng để:

1. **Kiểm thử tích hợp end-to-end** (Backend + Frontend + PostgreSQL 16 + Redis + Flyway migration) sau khi gộp thay đổi từ `backend`, `frontend` hoặc các nhánh tính năng.
2. **Thử nghiệm dữ liệu thực tế** (nhập Kế hoạch năm Đoàn–Hội, tạo sự kiện/công việc, kiểm tra phân quyền vai trò, email SMTP, Telegram Bot) mà **không ảnh hưởng dữ liệu sinh viên trên Production**.
3. **Nghiệm thu trước khi lên `main`**: chỉ mở PR / promote sang `main` sau khi toàn bộ CI Gate và kiểm tra trực tiếp trên `https://staging.vju-club.all1.vn` đạt 100%.

---

## Môi trường &amp; Cổng triển khai

| Thành phần | URL / Cấu hình Staging |
|---|---|
| **Frontend Web** | `https://staging.vju-club.all1.vn` |
| **Backend API** | `https://api-staging.vju-club.all1.vn` |
| **API Catalog** | `https://api-staging.vju-club.all1.vn/api/v1/api-catalog` |
| **GitHub Actions CD** | [`.github/workflows/deploy-stagging.yml`](.github/workflows/deploy-stagging.yml) |
| **Deploy Script** | [`deploy/deploy-stagging.sh`](deploy/deploy-stagging.sh) |

> Mọi commit push lên `stagging` (hoặc tag `v*-stagging*` / `v*-rc*`) tự động chạy **Backend CI Gate** + **Frontend CI Gate**, sau đó build &amp; deploy lên VPS Staging.

---

## Checklist nghiệm thu trước khi lên Production (`main`)

- [ ] **Backend CI**: `./mvnw -B test` (Testcontainers PostgreSQL 16) + OpenAPI contract checks (`python -m unittest discover -s docs/api/tests`) + Docker build đều PASS.
- [ ] **Frontend CI**: `pnpm run lint` + `pnpm run typecheck` + `pnpm test` + `pnpm run build` đều PASS.
- [ ] **Flyway Migration**: Khởi động sạch trên DB Staging, không xung đột schema và không phá vỡ dữ liệu hiện hữu.
- [ ] **Smoke Test trực tiếp trên Staging**:
  - Đăng nhập mật khẩu / Google `@st.vju.ac.vn` và kiểm tra phân quyền đúng vai trò (`DOANVJU`, Chủ nhiệm, Trưởng ban, Thành viên).
  - Kiểm tra các luồng vừa thay đổi trên cả Desktop và Mobile (`390×844`) cùng đa ngôn ngữ `VI / EN / JA`.
  - Xác minh `GET https://api-staging.vju-club.all1.vn/api/v1/api-catalog` và `GET /api/v1/public/clubs` trả `HTTP 200`.

---

## Quy ước làm việc trên nhánh này

- **Không dùng dữ liệu Staging làm nguồn sự thật** — dữ liệu Staging có thể được reset hoặc nạp lại bất cứ lúc nào để phục vụ QA.
- **Không sửa nóng trực tiếp trên VPS Staging** — mọi thay đổi phải đi qua commit Git và workflow `deploy-stagging.yml`.
- Khi chỉ cập nhật tài liệu không liên quan mã nguồn chạy, thêm `[skip ci]` vào commit message để tránh rebuild container không cần thiết.

---

## Tài liệu liên quan

- **Giới thiệu sản phẩm (Production)**: Xem nhánh [`main`](../../tree/main)
- **Tài liệu Backend**: [`backend/springboot/README.md`](backend/springboot/README.md)
- **Tài liệu Frontend**: [`frontend/README.md`](frontend/README.md)
- **Hợp đồng API &amp; Triển khai VPS**: [`docs/api/README.md`](docs/api/README.md) · [`docs/deploy/README.md`](docs/deploy/README.md)
