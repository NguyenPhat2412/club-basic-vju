# club-basic-vju

Hệ thống quản lý câu lạc bộ (CLB) cho Trường Đại học Việt Nhật (VJU): quản lý tài khoản, 12 CLB sinh viên, ban chuyên môn, tuyển thành viên, sự kiện & Cộng tác viên (CTV), nhiệm vụ/subtask, kho tài liệu tập trung 3 tầng, chat thời gian thực và phân quyền 3 phạm vi.

> **Trạng thái:** Hoàn thiện toàn bộ 4 giai đoạn cốt lõi cùng các phân hệ mở rộng (`112` PBI, `426` ca kiểm thử, `Flyway V1..V29`, `156` HTTP endpoints + STOMP WebSocket), đang vận hành thực tế trên Production (`https://vju-club.all1.vn`) và Staging (`https://staging.vju-club.all1.vn`).

## Mục lục

- [Tính năng](#tính-năng)
- [Công nghệ](#công-nghệ)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Bắt đầu nhanh](#bắt-đầu-nhanh)
- [Cấu hình](#cấu-hình)
- [Tổng quan API](#tổng-quan-api)
- [Phân quyền](#phân-quyền)
- [Quy ước API](#quy-ước-api)
- [Cơ sở dữ liệu](#cơ-sở-dữ-liệu)
- [Kiểm thử](#kiểm-thử)
- [Docker và CI](#docker-và-ci)
- [Quy trình phát triển](#quy-trình-phát-triển)
- [Tài liệu liên quan](#tài-liệu-liên-quan)

## Tính năng

- **Xác thực:** đăng ký sinh viên (`@st.vju.ac.vn`), đăng nhập bằng mật khẩu hoặc Google OAuth (`@st.vju.ac.vn`), đăng xuất, đổi mật khẩu. Hệ thống dùng phiên máy chủ lưu trong PostgreSQL (`spring_session` — cookie `CLUB_SESSION` HttpOnly) kết hợp bảo vệ CSRF (`XSRF-TOKEN` / `X-XSRF-TOKEN`).
- **Người dùng:** xem và sửa hồ sơ cá nhân, tìm kiếm và sắp xếp danh sách người dùng, khoá (`LOCKED`) hoặc vô hiệu hoá (`INACTIVE`) tài khoản, xóa/ẩn danh PII an toàn khi tài khoản đã có lịch sử CLB (`V21`). Tài khoản bị khoá mất quyền truy cập ngay lập tức (`AccountStatusFilter`).
- **Câu lạc bộ, Hình ảnh truyền thông & Tùy biến Tổng quan (`V22`, `V27`):** tạo, sửa, tìm kiếm, lọc theo lĩnh vực động từ CSDL, tải lên/stream trực tiếp logo & ảnh bìa (cover) của 12 CLB VJU, tùy biến trang tổng quan CLB theo 5 preset lĩnh vực (`overview_config`), bật/tắt hoạt động. Mã CLB là duy nhất, không phân biệt hoa thường.
- **Ban:** mỗi CLB có nhiều ban. Tên ban là duy nhất trong phạm vi một CLB.
- **Thành viên:** thêm thành viên vào CLB, tạm ngưng (`SUSPENDED` tự động tạm đình chỉ quyền CLB/ban), cho rời CLB. Hệ thống lưu **lịch sử** tham gia: mỗi lần tham gia là một membership riêng, người đã rời có thể được thêm lại. Khi rời CLB, thành viên tự động bị gỡ khỏi mọi ban.
- **Thành viên ban:** xếp thành viên vào ban, chuyển ban, gỡ khỏi ban. Chỉ xếp được thành viên đang hoạt động vào ban cùng CLB.
- **Phân quyền (`V5`, `V20`, `V26`):** danh mục quyền đầy đủ theo module, mỗi quyền được cấp theo một trong ba phạm vi `GLOBAL`, `CLUB` hoặc `DEPARTMENT` (hỗ trợ ủy quyền nội bộ cấp CLB). Mọi lần cấp và thu hồi đều được ghi audit log.
- **Vai trò:** vai trò là nhóm quyền ứng với một chức vụ. Có 5 vai trò hệ thống (Quản trị hệ thống, Chủ nhiệm, Phó chủ nhiệm, Trưởng ban, Thành viên); admin có thể tạo thêm vai trò tuỳ chỉnh. Vai trò được gán theo cùng cơ chế scope như quyền.
- **Sự kiện, Cộng tác viên (CTV), Nhiệm vụ & Điểm danh (`V14`, `V21`):** quản lý sự kiện CLB, cổng đăng ký Thành viên & CTV (khóa bi quan chống vượt chỉ tiêu), giao việc/subtask 1 cấp, điểm danh và hậu kiểm điểm danh trong cửa sổ cấu hình kèm lý do.
- **Kho tài liệu tập trung 3 tầng (`V10`, `V25`, `V26`):** quản lý tài liệu phân bản theo 3 cấp (`SYSTEM`, `CLUB`, `DEPARTMENT`), xem trước trực tuyến, xóa mềm/khôi phục, hỗ trợ lưu trữ Local, Cloudflare R2 và Google Drive.
- **Kênh Chat thời gian thực & Tóm tắt AI (`V14`, `V25`, `V28`, `V29`):** nhắn tin thời gian thực qua STOMP WebSocket (`/ws/chat`), đính kèm ảnh/video (`HTTP Range`) và tài liệu kho, trả lời tin nhắn, kho phản hồi nhanh (`/quick-reply`), thanh ghim tin nhắn kiểu Messenger và tóm tắt hội thoại bằng AI.
- **Đa ngôn ngữ AI & Không gian làm việc Đa tab (`V23`):** dịch thuật tự động giao diện và nội dung động (`vi`, `en`, `ja`) qua cổng AI **9router** kết hợp bộ nhớ đệm bền vững trên PostgreSQL (`i18n_translations`); tích hợp `WorkspaceTabBar`, tìm kiếm nhanh `Cmd+K` và chuẩn hóa nhãn biểu mẫu `(*)` / `(Tuỳ chọn)`.
- **Audit log:** mọi thao tác nghiệp vụ quan trọng (khoá/mở tài khoản, tạo/sửa CLB và ban, thêm/xoá thành viên, cấp/thu hồi quyền và vai trò…) đều được ghi lại, kèm người thực hiện, thời điểm và giá trị trước/sau. Tra cứu qua `GET /audit-logs`.
- **Bảo vệ:** giới hạn tần suất (rate limit) cho các endpoint nhạy cảm. Mọi lỗi trả về theo định dạng RFC 7807. Người không có quyền không thể dò xem một ID có tồn tại hay không.

## Công nghệ

| Thành phần | Công nghệ |
|---|---|
| Backend | Java 25 LTS, Spring Boot 4.1.1 (Web MVC, WebSocket STOMP, Security, Spring Session JDBC, Data JPA, Validation) |
| Cơ sở dữ liệu | PostgreSQL 16, Flyway (`V1`..`V29`) |
| Xác thực | Spring Session JDBC (`CLUB_SESSION` HttpOnly cookie), CSRF (`X-XSRF-TOKEN`), Google OAuth2 (`@st.vju.ac.vn`), BCrypt |
| Tài liệu API | OpenAPI 3.1 (`156` HTTP operations trên `21` module), springdoc / Swagger UI |
| Frontend | Next.js 16, React 19, TypeScript, TanStack Query 5, Tailwind CSS, pnpm (kiến trúc modular `≤ 400` dòng/tệp, bảng màu 60/30/10) |
| Kiểm thử | JUnit 5, Mockito, Spring MockMvc trên PostgreSQL thật (Testcontainers); `36/36` Frontend unit tests; Python `unittest` cho contract (`16/16 Pass`) |
| Hạ tầng | Docker Compose, Nginx TLS, GitHub Actions CI/CD (Stagging & Production), Local / Cloudflare R2 / Google Drive Storage |

## Cấu trúc thư mục

```text
.
├── backend/springboot/          # Backend Spring Boot (dịch vụ duy nhất)
│   ├── src/main/java/com/vju/club/
│   │   ├── annotation/          # Annotation phân quyền, public route và Bean Validation
│   │   │   └── validator/       # Các ConstraintValidator thực thi kiểm tra định dạng/độ dài
│   │   ├── bootstrap/           # Admin ban đầu và dữ liệu demo (chỉ profile local)
│   │   ├── common/              # Hằng số đường dẫn tập trung (ApiPaths), hằng số nghiệp vụ và phân trang
│   │   ├── config/              # Cấu hình ứng dụng: security, session, cache, CORS, OpenAPI, storage
│   │   ├── controller/          # Toàn bộ REST controller (kèm API catalog & OpenAPI docs): chỉ nhận và trả DTO
│   │   ├── dto/
│   │   │   ├── record/          # Record trung gian nội bộ / kết quả chiếu
│   │   │   ├── request/         # Java record cho request body, kèm Bean Validation
│   │   │   └── response/        # Java record cho response (kèm PageResponse, ApiCatalogEntry), bất biến
│   │   ├── entity/              # Base entity + JPA entity, chỉ dùng bên trong service/repository
│   │   ├── enums/               # Enum dùng chung cho entity, DTO và controller
│   │   ├── error/               # Xử lý lỗi chung (ApiException, GlobalExceptionHandler, ProblemDetail)
│   │   ├── exception/           # Exception theo nghiệp vụ (kế thừa ApiException)
│   │   ├── mapper/              # MapStruct: entity → DTO, code sinh lúc compile
│   │   ├── repository/          # Spring Data JPA repository
│   │   ├── security/            # Kiểm tra quyền, rate limit, filter trạng thái tài khoản
│   │   ├── service/             # Interface service: chỉ nhận và trả DTO
│   │   │   └── impl/            # XxxServiceImpl (@Service, @RequiredArgsConstructor): nghiệp vụ, quyền, audit
│   │   ├── specification/       # JPA Specification cho tìm kiếm động
│   │   └── storage/             # Interface DocumentStorage
│   │       └── impl/            # Lưu trữ tài liệu (Local & Cloudflare R2, kèm Redis cache)
│   ├── src/main/resources/
│   │   ├── db/migration/        # Flyway migrations
│   │   └── api/                 # Bản copy runtime của OpenAPI và catalog
│   ├── src/test/                # Unit test + integration test
│   └── Dockerfile
├── frontend/                    # Frontend Next.js: discovery, applications, memberships, events, schedule, management, notifications
├── deploy/                      # Cấu hình Docker Compose Production/Stagging, Nginx TLS và sao lưu tự động
├── docs/
│   ├── api/                     # OpenAPI 3.1 contract (156 endpoints), catalog, test contract (16/16 Pass)
│   ├── archi/                   # Kiến trúc tổng thể 3 tầng & luồng thời gian thực
│   ├── baseline/                # Quyết định PO, ma trận truy vết và hồ sơ nghiệm thu Giai đoạn 2, 3 & 4
│   ├── database/                # Hướng dẫn database & Flyway V1..V29
│   ├── decisions/               # Architecture Decision Records (ADR-001..ADR-006)
│   ├── deploy/                  # Vận hành VPS, Google OAuth2 và khôi phục pg_dump
│   ├── erd/                     # Sơ đồ thực thể liên kết (ERD) PostgreSQL 16
│   └── superpowers/             # Spec và kế hoạch thiết kế
├── docker-compose.yml           # PostgreSQL cho phát triển (cổng 5432)
├── docker-compose.test.yml      # PostgreSQL cho kiểm thử (cổng 55432, dữ liệu trên tmpfs)
└── .github/workflows/           # CI kiểm thử (backend.yml, frontend.yml) & CD phát hành (deploy-stagging.yml, deploy-production.yml)
```

Quy ước:
- **Chỉ làm việc với DTO ở ranh giới API.** Controller và interface service chỉ nhận/trả `record` trong `dto/`. Entity chỉ tồn tại bên trong service và repository.
- **DTO là Java `record`**: ngắn gọn, bất biến, không có logic. Response DTO không biết đến entity.
- **Chuyển entity → DTO bằng MapStruct** (`mapper/`), không dùng ModelMapper hay ObjectMapper. Mapper được sinh lúc compile và là Spring bean. Build được cấu hình `unmappedTargetPolicy=ERROR`, nên nếu thêm một trường vào DTO mà quên map thì compile sẽ báo lỗi ngay, thay vì lặng lẽ trả `null`.
- **Lombok cho code lặp:** entity dùng `@Getter`/`@Setter` (lớp nào cố ý không có setter cho một trường thì gắn `@Setter` theo từng trường); bean dùng `@RequiredArgsConstructor` để inject qua constructor. **Không dùng `@Data` cho entity**, vì `equals`/`hashCode`/`toString` sinh tự động sẽ chạm vào quan hệ lazy, gây load ngoài ý muốn và lặp vô hạn.
- **Phân quyền khai báo bằng annotation:** `@RequirePermission("role.manage")` hoặc `@RequirePermission(value = "club.update", clubId = "clubId")` đặt trên method service; `RequirePermissionAspect` kiểm tra trước khi method chạy. Giữ lời gọi `PermissionAuthorizationService.require(...)` viết tay khi phải tải entity rồi mới biết CLB/ban, khi permission key phụ thuộc request, hoặc khi method được gọi từ bên trong chính lớp đó (AOP không chạy với self-invocation). `RequirePermissionUsageTest` báo lỗi nếu annotation trỏ tới tham số không tồn tại.
- **Route công khai khai báo bằng `@PublicEndpoint`** trên handler; `SecurityConfig` tự đọc các route này, không còn danh sách URL viết cứng.
- **JPA Auditing:** mọi entity kế thừa `TimestampedEntity` tự lưu `created_by`/`updated_by` (`@CreatedBy`/`@LastModifiedBy`, lấy từ JWT của request; NULL khi không có người đăng nhập). Thời điểm (`created_at`/`updated_at`) do Hibernate ghi.
- **Validation** đặt trên request DTO: `@NotBlank` cho chuỗi bắt buộc, `@NotNull` cho UUID/enum/số và collection được phép rỗng, `@NotEmpty` cho collection phải có phần tử, `@Size`/`@Pattern`/`@URL` để giới hạn độ dài và định dạng. Mật khẩu dùng `@ValidPassword` (8 ký tự trở lên, tối đa 72 byte UTF-8 theo giới hạn của BCrypt).

- **Service không phụ thuộc Spring Security:** controller nhận tham số `Actor` (người đang gọi, lấy từ JWT qua `ActorArgumentResolver`) và truyền xuống service. Nhờ vậy service unit test được bằng một `Actor` giả, không cần dựng security context.
- **Kiểm tra quyền** nằm trong service và dùng chung `PermissionAuthorizationService`, vốn đọc view `effective_user_permissions` (gộp quyền trực tiếp và quyền từ vai trò).
- **Exception theo nghiệp vụ:** module có nhiều lỗi riêng (như `document`) khai báo mỗi lỗi một lớp trong `exception/`, kế thừa `ApiException` với status và `code` cố định (ví dụ `DocumentVersionConflictException` → `409 DOCUMENT_VERSION_CONFLICT`). `GlobalExceptionHandler` xử lý chung, không cần thêm handler.
- **File lưu ngoài database:** `DocumentStorage` có hai bản cài đặt: thư mục local (dev/test) và Cloudflare R2. File được ghi trước khi commit transaction; nếu transaction rollback thì file vừa ghi sẽ bị xoá. Xem [mục 9 README backend](backend/springboot/README.md#9-tài-liệu-clb-và-cloudflare-r2).
- **Truy vấn** đều nằm trong repository: JPQL cho truy vấn thường, SQL gốc khi cần view của PostgreSQL. Phân trang dùng `OffsetLimitRequest`.

## Bắt đầu nhanh

### Yêu cầu

- JDK 25 LTS
- Docker + Docker Compose
- Node.js 20+ và pnpm (nếu chạy frontend)
- Python 3 + PyYAML (nếu chạy test contract)

> Hướng dẫn chi tiết từng bước cho **macOS và Windows** (cài JDK/Docker, lệnh PowerShell/CMD, xử lý sự cố): xem [backend/springboot/README.md](backend/springboot/README.md).

### 1. Khởi động PostgreSQL

```bash
docker compose up -d postgres
```

### 2. Tạo `backend/springboot/.env.local`

Profile `local` tự đọc file này (trên mọi hệ điều hành), nên không cần đặt biến môi trường bằng tay:

```bash
cp backend/springboot/.env.local.example backend/springboot/.env.local
```

Đăng nhập bằng admin dùng chung `admin123@gmail.com` / `Admin123@` (tự tạo ở profile `local`, vai trò `SYSTEM_ADMIN`). Đặt `DEMO_USER_PASSWORD` nếu muốn có dữ liệu demo. File này đã được gitignore.

### 3. Chạy backend

```bash
cd backend/springboot
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

Trên Windows: `.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"` (PowerShell) hoặc `mvnw.cmd spring-boot:run -Dspring-boot.run.profiles=local` (CMD).

Flyway tự chạy migration khi khởi động. Backend lắng nghe ở `http://localhost:8080`. Profile `local` có sẵn JWT secret dùng cho phát triển; mọi môi trường khác bắt buộc đặt `JWT_SECRET`.

### 4. Dữ liệu demo (tuỳ chọn)

Khi `.env.local` có `DEMO_USER_PASSWORD`, backend sẽ tạo sẵn một bộ dữ liệu demo. Việc này chỉ diễn ra một lần: nếu CLB VJUA đã tồn tại thì bỏ qua.

| Dữ liệu | Chi tiết |
|---|---|
| CLB | `VJUA` (CLB Học thuật VJU) |
| 4 ban | Ban Truyền thông, Ban Chuyên môn, Ban Hậu cần, Ban Đối ngoại |
| `demo.a@vju.local` | Chủ nhiệm VJUA (vai trò `CLUB_PRESIDENT`), thuộc Ban Chuyên môn |
| `demo.b@vju.local` | Trưởng Ban Truyền thông (vai trò `DEPARTMENT_HEAD`) |
| `demo.c@vju.local` | Thành viên Ban Truyền thông, được cấp trực tiếp `club.view` và `member.view` |
| `demo.student@vju.local` | Sinh viên ACTIVE chưa là thành viên, dùng để thử gửi và theo dõi đơn tuyển thành viên |

Cả 4 user dùng chung mật khẩu `DEMO_USER_PASSWORD`. Dữ liệu demo không bao giờ được tạo ngoài profile `local`.

### 5. Thử API

- Swagger UI: http://localhost:8080/swagger-ui.html. Gọi `GET /api/v1/auth/csrf` rồi đăng nhập qua `POST /api/v1/auth/login` để trình duyệt nhận cookie phiên `CLUB_SESSION` (HttpOnly) và cookie `XSRF-TOKEN`.
- OpenAPI sinh tự động: http://localhost:8080/v3/api-docs
- Contract tĩnh OpenAPI 3.1: http://localhost:8080/api-docs/phase1.yaml
- Danh mục API (`156` endpoints): http://localhost:8080/api/v1/api-catalog

Đăng nhập dùng **cookie phiên** `CLUB_SESSION` (HttpOnly) và **CSRF**: request ghi dữ liệu phải gửi header `X-XSRF-TOKEN` bằng giá trị cookie `XSRF-TOKEN` (lấy qua `GET /api/v1/auth/csrf`). Ví dụ với curl, cookie được lưu trong file `jar.txt`:

```bash
curl -s -c jar.txt localhost:8080/api/v1/auth/csrf
curl -s -b jar.txt -c jar.txt -X POST localhost:8080/api/v1/auth/login -H 'Content-Type: application/json' -H "X-XSRF-TOKEN: $(awk '/XSRF-TOKEN/{print $7}' jar.txt)" -d '{"email":"admin123@gmail.com","password":"Admin123@"}'
curl -s -b jar.txt localhost:8080/api/v1/auth/me
```

Kiểm thử toàn bộ API bằng Postman CLI: `docs/api/postman/run.sh auth` và `docs/api/postman/run.sh documents` (xem [README backend](backend/springboot/README.md#kiểm-thử-api-bằng-postman-cli)).

### 6. Chạy frontend (tuỳ chọn)

```bash
cd frontend
pnpm install
pnpm dev
```

Frontend chạy ở `http://localhost:3000`. Đây cũng là origin duy nhất mà CORS của backend cho phép.

## Cấu hình

Backend đọc cấu hình từ biến môi trường:

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `JWT_SECRET` | *(không có, bắt buộc)* | Khoá ký JWT, tối thiểu 32 byte. Thiếu biến này thì app **không khởi động**. Profile `local` có sẵn giá trị dùng cho phát triển. |
| `JWT_ACCESS_TOKEN_TTL` | `15m` | Thời hạn access token |
| `JWT_REFRESH_TOKEN_TTL` | `30d` | Thời hạn refresh token |
| `DB_URL` | `jdbc:postgresql://localhost:5432/club` | Chuỗi kết nối PostgreSQL |
| `DB_USERNAME` / `DB_PASSWORD` | `club` / `club_local` | Tài khoản database |
| `SERVER_PORT` | `8080` | Cổng HTTP |
| `RATE_LIMIT_ENABLED` | `true` | Bật/tắt rate limit |
| `RATE_LIMIT_MAX_REQUESTS` | `60` | Số request tối đa trong một cửa sổ, tính theo từng IP và từng endpoint |
| `RATE_LIMIT_WINDOW` | `1m` | Độ dài cửa sổ rate limit |
| `FORWARD_HEADERS_STRATEGY` | `native` | Chỉ tin `X-Forwarded-For` đến từ proxy có IP nội bộ/loopback, để rate limit thấy đúng IP người dùng khi chạy sau nginx |
| `REFRESH_TOKEN_CLEANUP_CRON` | `0 30 3 * * *` | Lịch chạy job dọn refresh token |
| `REFRESH_TOKEN_CLEANUP_RETENTION` | `7d` | Thời gian giữ lại refresh token đã chết trước khi xoá |
| `BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD` | `admin123@gmail.com` / `Admin123@` | Tạo admin ban đầu (chỉ có tác dụng ở profile `local`) |
| `DEMO_USER_PASSWORD` | trống | Mật khẩu của 3 user demo; có giá trị thì tạo dữ liệu demo (chỉ profile `local`) |
| `DEMO_DATA_ENABLED` | `true` | Tắt hẳn việc tạo dữ liệu demo |

Các biến `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT` dùng để tuỳ chỉnh container trong `docker-compose.yml`.

## Tổng quan API

Mọi route nghiệp vụ nằm dưới `/api/v1` (tổng cộng **`156` HTTP operations trên `21` module** — xem danh sách đầy đủ tại [docs/api/README.md](docs/api/README.md)). Các route khám phá công khai (`/public/*`), đăng ký/đăng nhập (`/auth/*`), CSRF và danh mục API không yêu cầu phiên; mọi route còn lại xác thực qua cookie phiên `CLUB_SESSION` (`HttpOnly`) kèm header `X-XSRF-TOKEN` cho thao tác ghi dữ liệu.

| Nhóm | Route |
|---|---|
| **Auth** | `GET /auth/csrf` · `POST /auth/login` · `POST /auth/logout` · `POST /auth/change-password` · `GET /auth/me` |
| **Users** | `GET /users/me` · `PATCH /users/me` · `GET /users` · `POST /users` (admin tạo tài khoản) · `GET /users/{userId}` · `PATCH /users/{userId}/password` (admin đặt lại mật khẩu) · `PATCH /users/{userId}/status` |
| **Clubs** | `GET /clubs` · `POST /clubs` · `GET /clubs/{clubId}` · `PATCH /clubs/{clubId}` · `PATCH /clubs/{clubId}/status` |
| **Departments** | `GET /clubs/{clubId}/departments` · `POST /clubs/{clubId}/departments` · `GET /departments/{id}` · `PATCH /departments/{id}` · `PATCH /departments/{id}/status` |
| **Memberships** | `GET /clubs/{clubId}/memberships` (lọc `?status=`) · `POST /clubs/{clubId}/memberships` · `GET /memberships/{id}` · `PATCH /memberships/{id}` · `DELETE /memberships/{id}` |
| **Department members** | `GET /departments/{id}/members` · `POST /departments/{id}/members` · `PATCH /departments/{id}/members/{membershipId}` (chuyển ban) · `DELETE /departments/{id}/members/{membershipId}` |
| **Permissions** | `GET /permissions` · `GET /users/me/permissions` · `GET /users/{userId}/permissions` · `POST /users/{userId}/permissions` · `DELETE /users/{userId}/permissions/{permissionId}` · `GET /users/me/effective-permissions` · `GET /users/{userId}/effective-permissions` · `GET /permissions/groups` · `PUT /users/{userId}/permissions` |
| **Roles** | `GET /roles` · `POST /roles` · `GET /roles/{roleId}` · `PATCH /roles/{roleId}` · `GET /users/me/roles` · `GET /users/{userId}/roles` · `POST /users/{userId}/roles` · `DELETE /users/{userId}/roles/{assignmentId}` |
| **Audit** | `GET /audit-logs` (lọc theo `resourceType`, `resourceId`, `actorUserId`, `clubId`, `action`) |
| **Khác** | `GET /api-catalog` · `GET /api-docs/phase1.yaml` |

Chi tiết request/response nằm trong [docs/api/openapi.yaml](docs/api/openapi.yaml).

## Phân quyền

### Phạm vi và cơ chế kế thừa

Mỗi quyền được khai báo với một phạm vi mặc định. Khi cấp cho người dùng, quyền có thể được cấp ở **đúng phạm vi đó hoặc một phạm vi rộng hơn**, theo thứ tự `DEPARTMENT` < `CLUB` < `GLOBAL`:

- Cấp một quyền cấp ban (ví dụ `department.update`) ở phạm vi `CLUB` thì quyền đó áp dụng cho **mọi ban của CLB ấy**.
- Cấp ở phạm vi `GLOBAL` thì quyền áp dụng trên toàn hệ thống.
- Cấp hẹp hơn phạm vi mặc định bị từ chối với lỗi `PERMISSION_SCOPE_MISMATCH`.

Khi kiểm tra quyền, hệ thống xét lần lượt grant cấp ban, rồi grant cấp CLB, rồi grant global. Mỗi grant có thể là **quyền cấp trực tiếp** hoặc **quyền đến từ một vai trò** đang được gán. Quyền hoặc vai trò bị thu hồi hay vô hiệu hoá mất hiệu lực ngay lập tức.

`GET /users/me/effective-permissions` trả toàn bộ quyền người dùng đang thực sự có (kèm nguồn `DIRECT`/`ROLE`), để frontend ẩn/hiện chức năng.

### Vai trò

Vai trò là một nhóm quyền. Mỗi vai trò có phạm vi hẹp nhất có thể gán; vai trò chỉ được chứa các quyền có phạm vi bằng hoặc hẹp hơn phạm vi của nó. Ví dụ, vai trò cấp CLB không chứa được `user.view`.

| Vai trò hệ thống | Phạm vi | Quyền |
|---|---|---|
| `SYSTEM_ADMIN` | GLOBAL | Tất cả |
| `CLUB_PRESIDENT` | CLUB | `club.view`, `club.update`, mọi quyền `department.*`, `member.*`, `department.member.*` |
| `CLUB_VICE_PRESIDENT` | CLUB | `club.view`, `department.view`, `member.view`, `member.view_detail`, `member.add`, `member.update`, `department.member.*` |
| `DEPARTMENT_HEAD` | DEPARTMENT | `department.update`, `department.member.*` |
| `CLUB_MEMBER` | CLUB | `club.view`, `department.view`, `member.view` |

Vai trò hệ thống không sửa được qua API. Vai trò tuỳ chỉnh (tạo bằng quyền `role.manage`) có thể sửa tập quyền hoặc tắt đi, và thay đổi có hiệu lực ngay với mọi người đang giữ vai trò đó. Gán và thu hồi vai trò cần `permission.assign`/`permission.revoke`, và cũng được ghi audit log.

### Danh mục quyền

| Module | Quyền (phạm vi mặc định) |
|---|---|
| user | `user.view`, `user.update`, `user.active`, `user.inactive` (GLOBAL) |
| club | `club.create` (GLOBAL); `club.view`, `club.update`, `club.active`, `club.inactive` (CLUB) |
| department | `department.view`, `department.create` (CLUB); `department.update`, `department.activate`, `department.inactive` (DEPARTMENT) |
| member | `member.view`, `member.view_detail`, `member.add`, `member.update`, `member.remove` (CLUB) |
| department.member | `department.member.view`, `department.member.add`, `department.member.remove` (DEPARTMENT) |
| permission | `permission.view`, `permission.assign`, `permission.revoke` (GLOBAL) |
| role | `role.view`, `role.manage` (GLOBAL) |
| audit | `audit.view` (GLOBAL) |

Chuyển thành viên sang ban khác cần `department.member.remove` ở ban nguồn **và** `department.member.add` ở ban đích.

## Quy ước API

### Định dạng lỗi

Mọi lỗi trả về `application/problem+json` kèm trường `code` ổn định để frontend xử lý:

```json
{ "title": "CLUB_CODE_ALREADY_EXISTS", "status": 409, "detail": "Club code is already used", "code": "CLUB_CODE_ALREADY_EXISTS" }
```

| HTTP | Mã lỗi thường gặp |
|---|---|
| 400 | `VALIDATION_ERROR`, `INVALID_SORT`, `CURRENT_PASSWORD_INVALID`, `PERMISSION_SCOPE_MISMATCH`, `INVALID_PERMISSION_SCOPE`, `ROLE_SCOPE_MISMATCH`, `ROLE_PERMISSION_SCOPE_MISMATCH`, `INVALID_SCOPE_TARGET`, `ROLE_INACTIVE`, `CROSS_CLUB_ASSIGNMENT`, `CROSS_CLUB_MOVE`, `SAME_DEPARTMENT`, `AMBIGUOUS_PERMISSION_GRANT` |
| 401 | `UNAUTHORIZED`, `AUTH_TOKEN_EXPIRED` (access token hết hạn, nên gọi refresh), `INVALID_CREDENTIALS`, `INVALID_REFRESH_TOKEN` |
| 403 | `PERMISSION_DENIED`, `ACCOUNT_INACTIVE` |
| 404 | `NOT_FOUND` (route không tồn tại), `USER_NOT_FOUND`, `CLUB_NOT_FOUND`, `DEPARTMENT_NOT_FOUND`, `MEMBERSHIP_NOT_FOUND`, `CLUB_APPLICATION_NOT_FOUND`, … |
| 405 / 415 | `METHOD_NOT_ALLOWED`, `UNSUPPORTED_MEDIA_TYPE` |
| 409 | `EMAIL_ALREADY_EXISTS`, `STUDENT_CODE_ALREADY_EXISTS`, `CLUB_CODE_ALREADY_EXISTS`, `DEPARTMENT_NAME_ALREADY_EXISTS`, `MEMBERSHIP_ALREADY_EXISTS`, `ALREADY_CLUB_MEMBER`, `APPLICATION_ALREADY_PENDING`, `APPLICATION_ALREADY_REVIEWED`, `APPLICATION_CANNOT_BE_CANCELLED`, `DUPLICATE_MEMBERSHIP`, `CLUB_INACTIVE`, `USER_INACTIVE`, `DEPARTMENT_INACTIVE`, `MEMBERSHIP_NOT_ACTIVE`, `MEMBERSHIP_ALREADY_LEFT`, `PERMISSION_ALREADY_GRANTED`, `ROLE_ALREADY_ASSIGNED`, `ROLE_CODE_ALREADY_EXISTS`, `SYSTEM_ROLE_IMMUTABLE` |
| 429 | `RATE_LIMIT_EXCEEDED`, kèm các header `Retry-After`, `X-RateLimit-Limit` và `X-RateLimit-Remaining` |
| 500 | `INTERNAL_ERROR` (lỗi được ghi log ở server) |

Một số hành vi cần lưu ý:
- Khi hai request đồng thời cùng vi phạm ràng buộc duy nhất, request thua nhận 409 với cùng mã lỗi như lúc kiểm tra thông thường, không bao giờ ra 500.
- Với ID không tồn tại, chỉ người giữ quyền ở phạm vi `GLOBAL` nhận 404; người khác nhận 403. Nhờ vậy không ai dò được ID nào có thật.
- Đăng nhập sai mật khẩu và dùng email không tồn tại cho ra cùng một phản hồi. Lỗi `ACCOUNT_INACTIVE` chỉ hiện khi người đăng nhập nhập đúng mật khẩu.

### Phân trang

Các endpoint danh sách nhận `offset` (≥ 0, mặc định 0) và `limit` (1–100, mặc định 20). Giá trị ngoài khoảng bị trả 400. Kết quả có dạng:

```json
{ "items": [ ... ], "total": 42, "offset": 0, "limit": 20 }
```

`GET /users` nhận thêm `query`, `orderBy` (`email` | `fullName` | `createdAt` | `status`) và `orderType` (`asc` | `desc`).

## Cơ sở dữ liệu

Flyway quản lý schema tại `backend/springboot/src/main/resources/db/migration/`:

| Migration | Nội dung |
|---|---|
| `V1`..`V6` | Nền tảng `users`, `clubs`, `departments`, `memberships`, `department_members`, RBAC (`permissions`, `roles`, `effective_user_permissions`) và `audit_logs` bất biến |
| `V7`..`V10` | Đơn đăng ký CLB (`club_applications`), thông báo (`notifications`), cột audit `created_by`/`updated_by`, và quản lý tài liệu CLB (`documents`, `document_versions`) |
| `V11`..`V16` | Tài khoản do Admin cấp (`user.create`), phiên HTTP lưu trong PostgreSQL (`spring_session`), bắt buộc đổi mật khẩu lần đầu, sự kiện/nhiệm vụ/chat/AI (`events`, `tasks`, `chat_channels`, `ai_summaries`), Google OAuth (`google_subject`) và đồng bộ vai trò `CLUB_MEMBER` |
| `V17`..`V20` | Biểu mẫu ứng tuyển động (`club_application_forms`, `club_application_files`), trạng thái tài khoản `LOCKED` & giới hạn chức danh (`max_holders`), cấu hình hệ thống (`system_settings`), tách `internal_note`, khử trùng lặp thông báo (`uq_notifications_user_event_key`) và đình chỉ quyền khi membership `SUSPENDED` |
| `V21` | Hoàn thiện vận hành Giai đoạn 3–4: vai trò sự kiện (`event_role`), hậu kiểm điểm danh (`edit_reason`, `@Version`, `attendance_edit_window_hours`), phân rã subtask 1 cấp (`parent_task_id`, `overdue_notified_at`) và ẩn danh PII (`users.anonymized_at`) |
| `V22` | Lưu trữ và stream trực tiếp logo & ảnh bìa (cover) của 12 CLB VJU (`logo_storage_key`, `cover_storage_key`, content-type, kích thước tệp) |
| `V23` | Bảng bộ nhớ đệm dịch thuật đa ngôn ngữ AI `i18n_translations` (`uq_i18n_source_locale`) |
| `V24` | Mở rộng `system_settings` với các ngưỡng vận hành & giới hạn dung lượng tệp/ảnh đại diện (`allow_self_registration`, `attendance_opens_before_minutes`, `event_task_grace_days`, `chat_summaries_per_hour`, `chat_max_message_length`, `document_max_file_mb`, `club_image_max_mb`, `avatar_max_mb`) |
| `V25`..`V26` | Kho tài liệu tập trung 3 tầng (`SYSTEM` / `CLUB` / `DEPARTMENT` + `ck_documents_scope_target`), phân trang con trỏ & trạng thái đã đọc kênh chat (`chat_channel_reads`), mở rộng ủy quyền vai trò nội bộ cấp CLB |
| `V27` | Cấu hình tùy biến trang tổng quan CLB (`clubs.overview_config` JSONB object) cho 12 CLB sinh viên VJU |
| `V28`..`V29` | Đính kèm đa phương tiện chat (`chat_message_attachments` hỗ trợ `HTTP Range`), mẫu tin nhắn nhanh theo CLB (`chat_quick_replies`) và thanh ghim tin nhắn kiểu Messenger (`chat_messages.pinned`) |

Ràng buộc được đặt ngay ở tầng database, nên dữ liệu sai bị chặn kể cả khi ghi bằng SQL trực tiếp hoặc khi nhiều request chạy đồng thời:
- **Duy nhất, không phân biệt hoa thường:** email, mã sinh viên, mã CLB, và tên ban trong một CLB (unique index trên `lower(...)`). Mỗi user chỉ có tối đa một membership **chưa kết thúc** trong một CLB; các membership đã `LEFT` được giữ làm lịch sử.
- **Thành viên ban luôn cùng CLB:** `department_members.club_id` được ràng buộc bằng khoá ngoại ghép tới cả `departments(id, club_id)` lẫn `memberships(id, club_id)`, nên không thể xếp người vào ban của CLB khác.
- **CHECK** cho các cột trạng thái; cho quan hệ scope ↔ `club_id`/`department_id`; cho quy tắc `left_at` có giá trị **khi và chỉ khi** membership ở trạng thái `LEFT`; cho `permission_key = module.action`; và cho quy tắc `revoked_by` chỉ có khi đã có `revoked_at`.
- **Partial unique index** để một quyền hoặc vai trò không thể được cấp trùng khi grant cũ vẫn còn hiệu lực.
- **Trigger phạm vi:** grant quyền hoặc gán vai trò hẹp hơn phạm vi cho phép bị từ chối; vai trò không chứa được quyền rộng hơn phạm vi của nó.
- **Audit log bất biến:** không xoá được CLB hoặc ban đã có lịch sử phân quyền. Hệ thống chỉ khoá mềm bằng cột `status`.
- **Index:** mọi cột khoá ngoại đều có index; có index `(club_id, joined_at)` và `(department_id, joined_at)` cho các danh sách; và tìm theo email/mã CLB dùng được index nhờ truy vấn qua `lower(...)`.
- **Trigger `updated_at`:** cột này luôn được cập nhật, kể cả khi sửa dữ liệu ngoài ứng dụng.

Spring Session JDBC tự động dọn các phiên HTTP hết hạn trong bảng `spring_session`, và `TaskOverdueScheduler` định kỳ gắn cờ cảnh báo quá hạn (`overdue_notified_at`) kèm thông báo `TASK_OVERDUE` không trùng lặp.

Khi chạy, Hibernate chỉ `validate` schema chứ không tự sửa. Mọi thay đổi schema phải đi qua một migration mới, và không được sửa migration đã chạy. Xem thêm [docs/database/README.md](docs/database/README.md).

## Kiểm thử

```bash
# 590+ test backend: unit + migration + concurrency + integration (cần Docker đang chạy)
cd backend/springboot && ./mvnw test

# Kiểm tra OpenAPI 3.1 & API catalog contract (16 test từ thư mục gốc — 156 HTTP operations)
python3 -m unittest discover -s docs/api/tests -v

# Kiểm tra Frontend Next.js: lint + typecheck + 36 unit tests + production build
cd frontend && pnpm run lint && pnpm run typecheck && pnpm test && pnpm run build
```

- **Unit test:** kiểm tra logic auth, JWT, cấu hình secret/issuer, kiểm tra quyền, rate limit, bootstrap admin, và báo lỗi khi bản copy OpenAPI trong code lệch với bản trong `docs/`.
- **Integration test** (`src/test/java/com/vju/club/integration`): gọi API thật qua MockMvc trên PostgreSQL thật. Mỗi lần chạy dùng một schema riêng; base class `ApiIntegrationTest` dựng sẵn user `admin` (có mọi quyền) và `member` (không có quyền nào), cùng các CLB A/B và ban A1/A2/B1. Bộ test phủ:
  - Mọi endpoint, bao gồm các trường hợp biên và phân trang.
  - Phân quyền theo phạm vi.
  - Nhiều request đồng thời (race condition).
  - Token giả mạo hoặc hết hạn.
  - SQL injection.
  - Rate limit.

Integration test tự bật một container PostgreSQL 16 bằng **Testcontainers** (dùng chung cho cả lượt chạy, tự xoá khi xong), nên chỉ cần Docker đang chạy. Muốn dùng một database có sẵn, ví dụ `docker compose -f docker-compose.test.yml up -d` (cổng 55432), thì đặt `TEST_DB_URL=jdbc:postgresql://localhost:55432/club_test`, cùng `TEST_DB_USERNAME`/`TEST_DB_PASSWORD` nếu khác mặc định.

## Docker và CI

Build và chạy image backend:

```bash
docker build -t club-backend backend/springboot
docker run -p 8080:8080 \
  -e JWT_SECRET='<ít nhất 32 ký tự ngẫu nhiên>' \
  -e DB_URL=jdbc:postgresql://host.docker.internal:5432/club \
  club-backend
```

Container chạy bằng user thường (uid 10001), không dùng root.

GitHub Actions ([.github/workflows/backend.yml](.github/workflows/backend.yml)) chạy mỗi khi push lên `main` và cho mọi pull request. Workflow gồm: toàn bộ test backend (PostgreSQL 16 qua Testcontainers), kiểm tra contract bằng Python, và build Docker image.

## Quy trình phát triển

- **Đổi API:** sửa [docs/api/openapi.yaml](docs/api/openapi.yaml) và [docs/api/catalog.yml](docs/api/catalog.yml) trước, rồi copy sang `backend/springboot/src/main/resources/api/` (`phase1-openapi.yaml`, `catalog.yml`). Cả test Java lẫn test Python đều báo lỗi nếu hai bản lệch nhau.
- **Đổi schema:** thêm migration Flyway mới, không sửa migration đã chạy.
- **Thêm endpoint có kiểm tra quyền:** khai báo tham số `Actor actor` trong controller, rồi trong service gọi `PermissionAuthorizationService.require(actor, ...)`. Truyền cả `clubId` lẫn `departmentId` khi có để cơ chế kế thừa phạm vi hoạt động. Với ID không tồn tại, dùng `missingResource(...)`.
- **Trước khi push:** chạy `./mvnw test` và bộ test contract.

## Phase 2: Tuyển thành viên

Phase 2 bổ sung luồng:

`Student -> xem CLB ACTIVE -> gửi đơn -> theo dõi/hủy đơn -> reviewer theo scope CLB duyệt/từ chối -> APPROVED tạo Membership ACTIVE -> phân vào Department`.

Endpoint chính:

- `GET /api/v1/public/clubs` và `GET /api/v1/public/clubs/categories` khám phá CLB đang hoạt động và lĩnh vực hoạt động từ PostgreSQL.
- `POST /api/v1/clubs/{clubId}/applications` tạo đơn `PENDING` (tuân thủ giới hạn `/api/v1/system-settings`).
- `GET /api/v1/users/me/applications`, `GET /api/v1/users/me/applications/{applicationId}` và `PUT /api/v1/users/me/applications/{applicationId}` xem/cập nhật đơn cá nhân (ẩn tuyệt đối `internalNote` và `reviewedBy`).
- `PATCH /api/v1/users/me/applications/{applicationId}/cancel` hủy đơn đang `PENDING` (không xóa cứng để bảo toàn lịch sử & chống lách cooldown).
- `GET /api/v1/clubs/{clubId}/applications`, `GET /api/v1/clubs/{clubId}/applications/{applicationId}` và `PUT /api/v1/clubs/{clubId}/applications/{applicationId}` xem/cập nhật hồ sơ & ghi chú nội bộ theo scope CLB.
- `POST /api/v1/clubs/{clubId}/applications/{applicationId}/approve` hoặc `/reject` xử lý đơn (hỗ trợ `reviewNote`, `internalNote`, `departmentId` và `skipDepartmentAssignment`). Approve tạo Membership trong cùng transaction với cập nhật application và thông báo idempotent.
- `GET /api/v1/users/me/memberships` xem lịch sử membership cá nhân; `GET /api/v1/users/me/notifications` và `GET /api/v1/users/me/notifications/{notificationId}` xem chi tiết thông báo.

Quyền mới gồm `application.view`, `application.view_detail`, `application.create`, `application.cancel`, `application.update`, `application.manage_form`, `application.review`, `application.approve`, và `application.reject`; quyền quản lý đơn dùng scope `CLUB`. Applicant dùng ownership cho các thao tác cá nhân. Các migration `V7`, `V8`, `V17`, `V19` và `V20` hoàn thiện toàn bộ ràng buộc tuyển thành viên, tạm đình chỉ quyền CLB/ban khi membership `SUSPENDED`, và khử trùng lặp thông báo theo `event_key`.

## Tài liệu liên quan

- [Hồ sơ Quyết định Kiến trúc (`ADR-001`..`ADR-006`)](docs/decisions/README.md): lý do thiết kế, các phương án đã cân nhắc và những lưu ý kỹ thuật quan trọng
- [Kiến trúc hệ thống & Luồng thời gian thực](docs/archi/README.md)
- [Sơ đồ thực thể liên kết ERD (`V1..V29`)](docs/erd/README.md)
- [Backend README](backend/springboot/README.md): chi tiết chạy và kiểm thử backend trên macOS & Windows
- [Frontend README](frontend/README.md): cấu trúc module `≤ 400` dòng/tệp, bảng màu 60/30/10 và kiểm thử giao diện
- [API inventory và Swagger contract (`156` endpoints)](docs/api/README.md)
- [OpenAPI 3.1 contract](docs/api/openapi.yaml)
- [Hướng dẫn database (`V1..V29`)](docs/database/README.md)
- [Hướng dẫn triển khai Stagging/Production & Sao lưu](docs/deploy/README.md)
- [Quyết định PO Sprint 2 (`PB-55`, `PB-56`)](docs/baseline/phase2-po-decisions.md) & [Quyết định PO Sprint 3–4 (`PB-57`..`PB-61`)](docs/baseline/phase3-4-po-decisions.md)
- [Hồ sơ nghiệm thu & bàn giao Giai đoạn 3–4 (`112` PBI)](docs/baseline/phase3-4-baseline-and-handoff.md)
