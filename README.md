<div align="center">
  <h1>VJU ClubHub — Backend Service</h1>
  <p><strong>Nhánh dịch vụ Backend (<code>backend</code>) — Spring Boot 4 · Java 21 · PostgreSQL 16 · Redis 7 · OpenAPI 3.1 · WebSocket STOMP</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Java-21_LTS-ea580c?style=flat-square" alt="Java 21" />
    <img src="https://img.shields.io/badge/Spring_Boot-4.1.1-6db33f?style=flat-square" alt="Spring Boot 4.1.1" />
    <img src="https://img.shields.io/badge/PostgreSQL-16_%2B_Flyway-336791?style=flat-square" alt="PostgreSQL 16 + Flyway" />
    <img src="https://img.shields.io/badge/Auth-Session_%2B_CSRF_%2B_Google_OAuth2-0f172a?style=flat-square" alt="Session + CSRF + OAuth2" />
    <img src="https://img.shields.io/badge/CI-backend.yml-2563eb?style=flat-square" alt="Backend CI" />
  </p>
</div>

---

## Vai trò của nhánh `backend`

Nhánh `backend` chỉ chứa cây mã nguồn và tài liệu thuộc phạm vi **dịch vụ Backend &amp; Hợp đồng API** (`backend/springboot/`, `docs/`, `docker-compose*.yml`) để đội phát triển Backend làm việc tập trung, kiểm thử nhanh với Testcontainers và kiểm soát hợp đồng OpenAPI 3.1 trước khi gộp sang `stagging` / `main`.

---

## Kiến trúc &amp; Quy ước cốt lõi

```text
backend/springboot/src/main/java/com/vju/club/
├── controller/      # REST & WebSocket controllers (chỉ nhận/trả DTO record)
├── service/         # Interface nghiệp vụ + impl/ (@Transactional, phân quyền, audit)
├── repository/      # Spring Data JPA + native SQL cho effective_user_permissions
├── entity/          # JPA entities kế thừa TimestampedEntity (không dùng @Data)
├── dto/             # Java records bất biến (request/, response/, record/)
├── mapper/          # MapStruct compile-time (unmappedTargetPolicy = ERROR)
├── security/        # Actor, RBAC 3 phạm vi (GLOBAL/CLUB/DEPARTMENT), RateLimit, CSRF
├── storage/         # Lưu trữ tệp đa tầng (Local, Cloudflare R2, Google Drive)
└── config/          # Security, Session (JDBC/Redis), WebSocket STOMP, OpenAPI
```

- **Ranh giới DTO nghiêm ngặt**: Controller và interface Service không bao giờ trả Entity trực tiếp.
- **Phân quyền 3 phạm vi**: `DEPARTMENT < CLUB < GLOBAL` (qua `@RequirePermission` hoặc `PermissionAuthorizationService` đọc view `effective_user_permissions`).
- **Xác thực**: Cookie phiên `CLUB_SESSION` (`HttpOnly`, `SameSite=Lax`) + CSRF (`XSRF-TOKEN` / `X-XSRF-TOKEN`) + Google OAuth2 `@st.vju.ac.vn` + 2FA OTP.
- **Chuẩn lỗi &amp; Kiểm toán**: Mọi lỗi trả theo RFC 7807 (`ProblemDetail`); mọi thao tác nhạy cảm ghi `audit_logs`.

---

## Chạy nhanh Backend trên máy

> Yêu cầu: **JDK 21**, **Docker**, và **Python 3 + PyYAML** (nếu chạy contract test).

```bash
# 1. Khởi động PostgreSQL 16 (cổng 5432)
docker compose up -d postgres

# 2. Tạo file cấu hình local (gitignore)
cp backend/springboot/.env.local.example backend/springboot/.env.local

# 3. Khởi chạy Spring Boot (profile local — Flyway tự động migrate)
cd backend/springboot
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

- **API Base**: `http://localhost:8080/api/v1`
- **Swagger UI**: `http://localhost:8080/swagger-ui.html`
- **API Catalog**: `http://localhost:8080/api/v1/api-catalog`
- **Tài khoản Admin local**: `admin123@gmail.com` / `Admin123@`

---

## Kiểm thử &amp; CI Gate

```bash
# 1. Toàn bộ unit + integration tests trên PostgreSQL thật (Testcontainers)
cd backend/springboot && ./mvnw -B test

# 2. Kiểm tra hợp đồng OpenAPI 3.1
python3 -m unittest discover -s docs/api/tests

# 3. Kiểm tra build Docker image production
docker build -t club-backend backend/springboot
```

Workflow kiểm thử tự động: [`.github/workflows/backend.yml`](.github/workflows/backend.yml).

---

## Tài liệu chi tiết cho Backend

| Tài liệu | Đường dẫn |
|---|---|
| Hướng dẫn cài đặt macOS/Windows, biến môi trường, R2 &amp; xử lý sự cố | [`backend/springboot/README.md`](backend/springboot/README.md) |
| Hợp đồng OpenAPI 3.1, API Catalog &amp; Postman Suite | [`docs/api/README.md`](docs/api/README.md) |
| Cơ sở dữ liệu, Flyway Migrations &amp; Sơ đồ ERD | [`docs/database/README.md`](docs/database/README.md) · [`docs/erd/README.md`](docs/erd/README.md) |
| Kiến trúc hệ thống &amp; Architecture Decision Records (ADR) | [`docs/archi/README.md`](docs/archi/README.md) · [`docs/decisions/README.md`](docs/decisions/README.md) |
| Tổng quan sản phẩm (Production) | Nhánh [`main`](../../tree/main) |
