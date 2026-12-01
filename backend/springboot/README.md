# Backend – VJU Club

Spring Boot 4 (Java 25 LTS) + PostgreSQL 16. Tài liệu này hướng dẫn chạy backend trên **macOS** và **Windows**, từ máy chưa cài gì đến lúc gọi được API.

> Mọi lệnh bên dưới chạy từ thư mục **gốc của repo** (`club-basic-vju/`), trừ khi có ghi `cd backend/springboot`.
> Ở mỗi bước, chọn đúng khối lệnh theo hệ điều hành: **macOS** (Terminal / zsh), **Windows – PowerShell** hoặc **Windows – CMD**.

## Mục lục

1. [Cài đặt công cụ](#1-cài-đặt-công-cụ)
2. [Khởi động PostgreSQL](#2-khởi-động-postgresql)
3. [Tạo file `.env.local`](#3-tạo-file-envlocal)
4. [Chạy backend](#4-chạy-backend)
5. [Kiểm tra backend đã chạy](#5-kiểm-tra-backend-đã-chạy)
6. [Chạy test](#6-chạy-test)
7. [Build file JAR và Docker image](#7-build-file-jar-và-docker-image)
8. [Xử lý sự cố thường gặp](#8-xử-lý-sự-cố-thường-gặp)
9. [Tài liệu CLB và Cloudflare R2](#9-tài-liệu-clb-và-cloudflare-r2)
10. [Tham khảo](#10-tham-khảo)

## 1. Cài đặt công cụ

| Công cụ | Phiên bản | Dùng để |
|---|---|---|
| JDK | **25 LTS** | Biên dịch và chạy backend |
| Docker Desktop | mới nhất | Chạy PostgreSQL, và chạy integration test (Testcontainers) |
| Git | bất kỳ | Lấy mã nguồn |

Maven **không cần cài**: repo đã có Maven Wrapper (`mvnw` cho macOS, `mvnw.cmd` cho Windows). Lần chạy đầu, wrapper sẽ tự tải Maven 3.9.

**macOS** (dùng [Homebrew](https://brew.sh)):

```bash
brew install --cask temurin@25
```

```bash
brew install --cask docker-desktop
```

**Windows – PowerShell** (dùng `winget`, có sẵn trên Windows 10/11):

```powershell
winget install EclipseAdoptium.Temurin.25.JDK
```

```powershell
winget install Docker.DockerDesktop
```

```powershell
winget install Git.Git
```

Trên Windows, Docker Desktop cần **WSL 2**; trình cài đặt sẽ hướng dẫn bật nếu máy chưa có. Sau khi cài xong, **mở lại terminal** để nhận biến `PATH` và `JAVA_HOME` mới.

Kiểm tra (lệnh giống nhau trên mọi hệ điều hành):

```bash
java -version
```

```bash
docker version
```

`java -version` phải hiện `25`. `docker version` phải hiện cả phần **Server**; nếu chỉ thấy Client, nghĩa là Docker Desktop chưa được mở.

## 2. Khởi động PostgreSQL

Mở **Docker Desktop** trước, rồi chạy lệnh dưới đây ở thư mục gốc repo. Lệnh giống nhau trên mọi hệ điều hành:

```bash
docker compose up -d postgres
```

PostgreSQL chạy ở `localhost:5432` (database `club`, user `club`, mật khẩu `club_local`). Dữ liệu được giữ trong volume Docker, nên tắt máy rồi bật lại vẫn còn.

**Nếu cổng 5432 đã bị chiếm** (thường do máy đã cài sẵn PostgreSQL), hãy cho container chạy ở cổng khác, ví dụ 5433. Sau đó khai báo `DB_URL` trong `.env.local` ở bước 3.

**macOS**:

```bash
POSTGRES_PORT=5433 docker compose up -d postgres
```

**Windows – PowerShell**:

```powershell
$env:POSTGRES_PORT="5433"; docker compose up -d postgres
```

**Windows – CMD**:

```bat
set "POSTGRES_PORT=5433" && docker compose up -d postgres
```

Dừng PostgreSQL (dữ liệu vẫn giữ nguyên):

```bash
docker compose stop postgres
```

## 3. Tạo file `.env.local`

Profile `local` tự đọc file `backend/springboot/.env.local`. File này chứa tài khoản admin đầu tiên, mật khẩu cho user demo và (nếu cần) `DB_URL`. Spring Boot đọc file trực tiếp, nên **cách làm giống hệt nhau trên macOS và Windows**, không cần `export` hay `set` biến môi trường.

Tạo file từ bản mẫu:

**macOS**:

```bash
cp backend/springboot/.env.local.example backend/springboot/.env.local
```

**Windows – PowerShell**:

```powershell
Copy-Item backend\springboot\.env.local.example backend\springboot\.env.local
```

**Windows – CMD**:

```bat
copy backend\springboot\.env.local.example backend\springboot\.env.local
```

> **Tài khoản admin dùng chung khi phát triển:** `admin123@gmail.com` / `Admin123@`. Tài khoản này được tạo tự động ở lần chạy đầu tiên với profile `local`, kể cả khi không có `.env.local`, và có vai trò `SYSTEM_ADMIN`. Nó **chỉ** tồn tại ở profile `local`; môi trường thật không bao giờ tạo tài khoản này.

Mở `backend/springboot/.env.local` và sửa lại các giá trị nếu cần:

```properties
# Chỉ đặt nếu muốn admin khác với admin123@gmail.com / Admin123@:
# BOOTSTRAP_ADMIN_EMAIL=...
# BOOTSTRAP_ADMIN_PASSWORD=...
DEMO_USER_PASSWORD=mat-khau-demo-cua-ban
# Bỏ dấu # nếu PostgreSQL chạy ở cổng khác 5432:
# DB_URL=jdbc:postgresql://localhost:5433/club
```

- `.env.local` đã nằm trong `.gitignore`, nên **không bao giờ bị commit**.
- Mật khẩu cần từ 8 ký tự trở lên và tối đa 72 byte (giới hạn của BCrypt; mỗi chữ có dấu chiếm 2–3 byte).
- Biến môi trường thật, nếu có đặt, luôn được ưu tiên hơn giá trị trong `.env.local`.
- Không tạo file này cũng được: backend vẫn chạy và có admin dùng chung ở trên, chỉ là không có dữ liệu demo.

## 4. Chạy backend

**macOS**:

```bash
cd backend/springboot
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

**Windows – PowerShell** (bắt buộc đặt tham số `-D...` trong dấu nháy kép; nếu không, PowerShell sẽ cắt tham số ở dấu chấm):

```powershell
cd backend\springboot
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"
```

**Windows – CMD**:

```bat
cd backend\springboot
mvnw.cmd spring-boot:run -Dspring-boot.run.profiles=local
```

Khi log hiện dòng `Started ClubApplication`, backend đã sẵn sàng ở `http://localhost:8080`. Khi khởi động, backend sẽ:

- Tự chạy migration Flyway (`src/main/resources/db/migration`) để tạo hoặc cập nhật schema.
- Tạo admin theo `BOOTSTRAP_ADMIN_*` và gán vai trò `SYSTEM_ADMIN`. Nếu admin đã tồn tại thì bỏ qua.
- Nếu có `DEMO_USER_PASSWORD`: tạo CLB demo `VJUA` cùng 4 ban và các user `demo.a`, `demo.b`, `demo.c`, `demo.student` (`@vju.local`). Việc này chỉ làm một lần.

Dừng backend bằng `Ctrl + C`.

**Vì sao phải dùng profile `local`:** ngoài `local` (và `test`), backend **bắt buộc** biến môi trường `JWT_SECRET` dài ít nhất 32 byte, và sẽ từ chối khởi động nếu thiếu. Profile `local` có sẵn một secret chỉ dùng cho phát triển.

## 5. Kiểm tra backend đã chạy

Mở trình duyệt:

- Swagger UI: <http://localhost:8080/swagger-ui.html>
- Danh mục API: <http://localhost:8080/api/v1/api-catalog>

Cách thử trên Swagger:
1. Gọi `GET /api/v1/auth/csrf` để trình duyệt nhận cookie `XSRF-TOKEN`.
2. Gọi `POST /api/v1/auth/login` với email và mật khẩu admin trong `.env.local` (kèm header `X-XSRF-TOKEN` khớp giá trị cookie `XSRF-TOKEN`) để nhận cookie phiên `CLUB_SESSION` (`HttpOnly`).
3. Từ đó mọi route bảo vệ trong cùng phiên trình duyệt đều gọi được (xem chi tiết tại [ADR-001](../../docs/decisions/ADR-001-postgresql-stateful-sessions-and-csrf.md)).

Đăng nhập từ terminal (lưu cookie phiên + CSRF vào `jar.txt`):

**macOS**:

```bash
curl -s -c jar.txt http://localhost:8080/api/v1/auth/csrf
curl -s -b jar.txt -c jar.txt -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -H "X-XSRF-TOKEN: $(awk '/XSRF-TOKEN/{print $7}' jar.txt)" \
  -d '{"email":"admin123@gmail.com","password":"Admin123@"}'
curl -s -b jar.txt http://localhost:8080/api/v1/auth/me
```

**Windows – PowerShell**:

```powershell
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Invoke-RestMethod -Uri http://localhost:8080/api/v1/auth/csrf -WebSession $session | Out-Null
$xsrf = ($session.Cookies.GetCookies("http://localhost:8080") | Where-Object Name -eq "XSRF-TOKEN").Value
Invoke-RestMethod -Method Post -Uri http://localhost:8080/api/v1/auth/login -WebSession $session `
  -Headers @{ "X-XSRF-TOKEN" = $xsrf } -ContentType "application/json" `
  -Body '{"email":"admin123@gmail.com","password":"Admin123@"}'
```

Trên Windows PowerShell 5, lệnh `curl` thực chất là `Invoke-WebRequest`. Nếu muốn dùng curl thật, gõ `curl.exe`.

Ngoài ra có thể chạy bộ kiểm tra phiên đăng nhập & CSRF bằng Postman CLI (`npm install -g postman-cli`), xem `docs/api/postman/`.

## 6. Chạy test

Test cần **Docker Desktop đang chạy**: integration test tự bật một container PostgreSQL 16 qua Testcontainers, rồi tự xoá khi xong. Không cần chạy `docker compose` trước.

**macOS**:

```bash
cd backend/springboot
./mvnw test
```

**Windows – PowerShell**:

```powershell
cd backend\springboot
.\mvnw.cmd test
```

**Windows – CMD**:

```bat
cd backend\springboot
mvnw.cmd test
```

Chạy một lớp test hoặc một test cụ thể (trên PowerShell nhớ đặt trong dấu nháy kép):

```bash
./mvnw test -Dtest=AuthApiTest
```

```powershell
.\mvnw.cmd test "-Dtest=AuthApiTest#refreshRotatesTokensAndOldOneBecomesUseless"
```

Muốn chạy test trên một database có sẵn thay vì Testcontainers, khởi động DB test (`docker compose -f docker-compose.test.yml up -d`, cổng 55432) rồi đặt biến `TEST_DB_URL=jdbc:postgresql://localhost:55432/club_test` trước khi chạy test.

## 7. Build file JAR và Docker image

**macOS**:

```bash
cd backend/springboot
./mvnw package -DskipTests
```

**Windows – PowerShell**:

```powershell
cd backend\springboot
.\mvnw.cmd package "-DskipTests"
```

File JAR được tạo tại `target/club-backend-0.0.1-SNAPSHOT.jar`. Khi chạy JAR **không** dùng profile `local`, phải tự cung cấp `JWT_SECRET` và thông tin database:

**macOS**:

```bash
JWT_SECRET='mot-chuoi-ngau-nhien-dai-it-nhat-32-ky-tu' DB_URL=jdbc:postgresql://localhost:5432/club java -jar target/club-backend-0.0.1-SNAPSHOT.jar
```

**Windows – PowerShell**:

```powershell
$env:JWT_SECRET="mot-chuoi-ngau-nhien-dai-it-nhat-32-ky-tu"; $env:DB_URL="jdbc:postgresql://localhost:5432/club"; java -jar target\club-backend-0.0.1-SNAPSHOT.jar
```

Docker image (lệnh giống nhau trên mọi hệ điều hành, chạy từ thư mục gốc repo):

```bash
docker build -t club-backend backend/springboot
```

## 8. Xử lý sự cố thường gặp

| Triệu chứng | Nguyên nhân và cách xử lý |
|---|---|
| `java: command not found` / `'java' is not recognized` | JDK chưa cài, hoặc terminal được mở trước khi cài. Mở lại terminal. Trên Windows, kiểm tra biến `JAVA_HOME` trỏ đúng thư mục JDK 25. |
| `release version 25 not supported` | Máy đang dùng JDK cũ. `java -version` phải là 25. Trên macOS có thể chọn bằng `export JAVA_HOME=$(/usr/libexec/java_home -v 25)`. |
| `zsh: permission denied: ./mvnw` (macOS) | Chạy `chmod +x mvnw` trong `backend/springboot` một lần. |
| `/bin/sh^M: bad interpreter` khi chạy `./mvnw` | File `mvnw` bị đổi sang kiểu xuống dòng của Windows. Repo đã khai báo trong `.gitattributes` để `mvnw` luôn dùng LF; clone lại hoặc chạy `git checkout -- mvnw`. |
| PowerShell báo `Unknown lifecycle phase ".run.profiles=local"` | Thiếu dấu nháy kép quanh tham số `-D...`. Dùng `"-Dspring-boot.run.profiles=local"`. |
| `Connection to localhost:5432 refused` | PostgreSQL chưa chạy (xem bước 2), hoặc chạy ở cổng khác mà chưa khai báo `DB_URL` trong `.env.local`. |
| `password authentication failed for user "club"` | Cổng 5432 đang là một PostgreSQL khác cài sẵn trên máy, không phải container. Chạy container ở cổng 5433 và đặt `DB_URL` (bước 2 và 3). |
| `Bind for 0.0.0.0:5432 failed: port is already allocated` | Cổng 5432 đã bị chiếm. Xem tiến trình đang dùng cổng: macOS `lsof -nP -iTCP:5432 -sTCP:LISTEN`, Windows `netstat -ano \| findstr :5432`. Hoặc dùng cổng 5433 như ở bước 2. |
| `Port 8080 was already in use` | Một backend khác đang chạy. Tắt nó đi, hoặc thêm `SERVER_PORT=8081` vào `.env.local`. |
| `app.security.jwt.secret is not configured` | Đang chạy mà không bật profile `local`. Thêm `-Dspring-boot.run.profiles=local`, hoặc đặt biến `JWT_SECRET`. |
| Không đăng nhập được bằng tài khoản admin | `.env.local` không nằm đúng chỗ (phải là `backend/springboot/.env.local`), hoặc backend không được chạy từ thư mục `backend/springboot`. Nếu admin đã được tạo trước đó với mật khẩu khác, việc sửa `.env.local` sẽ không đổi mật khẩu cũ. |
| Test báo `Could not find a valid Docker environment` | Docker Desktop chưa mở. Trên Windows, kiểm tra Docker Desktop đang dùng WSL 2 backend. |
| `app.storage.type=r2 needs R2_...` | Đã đặt `STORAGE_TYPE=r2` nhưng thiếu thông tin R2. Bổ sung các biến được nêu tên, hoặc bỏ `STORAGE_TYPE` để dùng thư mục local. |
| Upload trả `502 DOCUMENT_STORAGE_ERROR` khi dùng R2 | Sai endpoint/key, token không có quyền ghi vào bucket, hoặc bucket không tồn tại. Chi tiết nằm trong log của backend. |
| `Validate failed: Migrations have failed validation` | Một file migration đã chạy bị sửa sau đó. Không bao giờ sửa migration cũ; hãy thêm file `V<n>__...sql` mới. Với DB dev có thể xoá làm lại bằng `docker compose down -v` (**mất toàn bộ dữ liệu dev**). |

## 9. Tài liệu CLB và Cloudflare R2

Module `document` lưu file của CLB. **Metadata** nằm trong PostgreSQL, gồm hai bảng:
- `documents`: tên, `path`, chủ sở hữu, `version`, cờ `deleted`, thời gian tạo/sửa, `app_detail_key`.
- `document_versions`: lịch sử, không bao giờ bị sửa.

**Nội dung file** nằm ở một trong hai nơi:

| `STORAGE_TYPE` | File nằm ở | Dùng khi |
|---|---|---|
| `local` (mặc định) | `backend/springboot/data/documents/` (git-ignored) | Phát triển, chạy test |
| `r2` | Bucket Cloudflare R2, qua API tương thích S3 | Môi trường chạy thật |

### Bật R2

1. Vào Cloudflare → **R2** → **Manage API Tokens** → tạo token có quyền **Object Read & Write**, giới hạn trong bucket `club-basic-vju`.
2. Thêm vào `backend/springboot/.env.local`. Khi deploy thì đặt thành biến môi trường; **không bao giờ** commit:

   ```properties
   STORAGE_TYPE=r2
   R2_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
   R2_BUCKET=club-basic-vju
   R2_ACCESS_KEY_ID=<access key id>
   R2_SECRET_ACCESS_KEY=<secret access key>
   ```

3. Chạy lại backend. Nếu thiếu biến nào, backend sẽ báo rõ tên biến đó (ví dụ `app.storage.type=r2 needs R2_BUCKET`) và dừng khởi động.

### Vì sao tài liệu **không** đi qua `cdn.cbv.all1.vn`

Gắn custom domain vào một bucket R2 sẽ **công khai toàn bộ bucket**. Ai biết `path` cũng tải được file, kể cả khi:
- họ không thuộc CLB đó;
- file đã bị xoá mềm.

Vì vậy bucket chứa tài liệu phải ở chế độ **private**. Có hai cách tải file:
- `GET /documents/{id}/download`: file được stream qua backend, có kiểm tra quyền.
- `GET /documents/{id}/download-url`: backend kiểm tra quyền, rồi trả về link presigned. Link này trỏ thẳng vào endpoint S3 của R2, hết hạn sau `DOCUMENT_DOWNLOAD_URL_TTL` (mặc định 5 phút), phù hợp với file lớn.

CDN nên dùng cho file công khai như logo, ảnh bìa CLB hay avatar. Hãy đặt các file này trong **một bucket riêng** gắn với `cdn.cbv.all1.vn`, đừng dùng chung với bucket tài liệu.

### API

| Method | Path | Quyền | Ghi chú |
|---|---|---|---|
| GET | `/api/v1/clubs/{clubId}/documents` | `document.view` | Phân trang. Lọc theo `name` (chứa chuỗi), `appDetailKey`, `deleted=true` (cần thêm `document.restore`) |
| GET | `/api/v1/clubs/{clubId}/documents/count` | `document.view` | Đếm tài liệu (getDocCount) |
| GET | `/api/v1/clubs/{clubId}/documents/names` | `document.view` | Danh sách tên, sắp xếp A–Z (getDocumentNames) |
| POST | `/api/v1/clubs/{clubId}/documents` | `document.upload` | `multipart/form-data`: `file`, tuỳ chọn `name`, `appDetailKey` |
| GET | `/api/v1/documents/{id}` | `document.view` | |
| PATCH | `/api/v1/documents/{id}` | chủ sở hữu hoặc `document.update` | Đổi `name` (giữ nguyên đuôi file), `appDetailKey` (gửi `""` để xoá) |
| DELETE | `/api/v1/documents/{id}` | chủ sở hữu hoặc `document.delete` | **Xoá mềm**: file vẫn còn trong storage |
| POST | `/api/v1/documents/{id}/restore` | `document.restore` | Khôi phục |
| GET / POST | `/api/v1/documents/{id}/versions` | `document.view` / `document.upload` | Xem lịch sử / tải lên phiên bản mới (tuỳ chọn `expectedVersion`) |
| GET | `/api/v1/documents/{id}/download` | `document.view` | Tuỳ chọn `?version=N` |
| GET | `/api/v1/documents/{id}/download-url` | `document.view` | Link presigned. Khi dùng `local`, trả về đường dẫn `/download` |

Ví dụ upload (macOS / Linux):

Sau khi đăng nhập bằng curl với file cookie `jar.txt` (xem README gốc):

```bash
curl -b jar.txt -X POST http://localhost:8080/api/v1/clubs/<clubId>/documents -H "X-XSRF-TOKEN: $(awk '/XSRF-TOKEN/{print $7}' jar.txt)" -F "file=@noi-quy.pdf" -F appDetailKey=club.rules
```

### Kiểm thử API bằng Postman CLI

Hai collection trong `docs/api/postman/` dùng đúng cơ chế đăng nhập thật (cookie `CLUB_SESSION` + header `X-XSRF-TOKEN`), đổi người dùng bằng cách đăng nhập lại:

| Collection | Nội dung |
|---|---|
| `auth` | CSRF, đăng nhập/sai mật khẩu, không có API đăng ký, admin tạo tài khoản, đổi mật khẩu, đăng xuất, admin đặt lại mật khẩu, khoá/mở khoá, giới hạn đăng nhập |
| `documents` | Upload, file bất thường, danh sách/đếm/tên, phiên bản, tải xuống, link R2, đổi tên, phân quyền, xoá mềm/khôi phục |

```bash
docs/api/postman/run.sh documents
```

```bash
docs/api/postman/run.sh auth
```

- Mặc định chạy với `http://localhost:8080`; truyền URL khác ở tham số thứ hai.
- Tài khoản admin: biến `ADMIN_EMAIL`/`ADMIN_PASSWORD`, nếu không có thì lấy `BOOTSTRAP_ADMIN_*` trong `.env.local`, cuối cùng là `admin123@gmail.com` / `Admin123@`.
- Chạy `documents` trước `auth`: nhóm cuối của `auth` cố ý làm cạn giới hạn đăng nhập, các lần đăng nhập trong 1 phút sau đó sẽ bị trả `429`.
- Sau khi sửa bộ sinh (`build_auth_collection.py`, `build_documents_collection.py`), chạy lại `python3 <file>` để tạo file `.postman_collection.json`.

Quyền theo vai trò:
- `SYSTEM_ADMIN` và `CLUB_PRESIDENT`: đủ 5 quyền.
- `CLUB_VICE_PRESIDENT`: mọi quyền trừ `restore`.
- `CLUB_MEMBER`: chỉ `view`.

### File bất thường bị chặn

| Mã lỗi | Status | Ví dụ |
|---|---|---|
| `INVALID_DOCUMENT_NAME` | 400 | `../a.pdf`, `a/b.pdf`, `CON.pdf`, `.hidden.pdf`, tên không có đuôi, ký tự `<>:"\|?*`, tên dài quá 255 byte |
| `SUSPICIOUS_DOCUMENT_NAME` | 400 | `invoice.exe.pdf`, ký tự đảo chiều U+202E (`invoice‮fdp.exe`), ký tự vô hình, chuỗi dấu cách dài trước đuôi file |
| `UNSUPPORTED_DOCUMENT_TYPE` | 415 | Đuôi không thuộc danh sách cho phép (pdf, doc(x), xls(x), ppt(x), txt, csv, md, png, jpg, gif, webp, zip) |
| `DOCUMENT_CONTENT_MISMATCH` | 400 | File `.exe` đổi tên thành `.pdf`. Backend so khớp byte đầu file với đuôi, `Content-Type` không lấy từ client |
| `EMPTY_DOCUMENT` / `DOCUMENT_TOO_LARGE` | 400 / 413 | File rỗng / lớn hơn `DOCUMENT_MAX_FILE_SIZE` |
| `DOCUMENT_VERSION_CONFLICT` | 409 | `expectedVersion` không phải phiên bản hiện tại (người khác vừa sửa) |
| `DOCUMENT_TYPE_CHANGED` | 400 | Phiên bản mới hoặc tên mới có đuôi khác (`.pdf` thành `.png`) |
| `DOCUMENT_VERSION_UNCHANGED` | 409 | Nội dung giống hệt phiên bản hiện tại (cùng SHA-256) |
| `DOCUMENT_VERSION_NOT_FOUND` / `INVALID_DOCUMENT_VERSION` | 404 / 400 | `?version=99` / `?version=0` |
| `DOCUMENT_NAME_ALREADY_EXISTS` | 409 | Trùng tên với một tài liệu chưa xoá trong CLB (không phân biệt hoa thường) |
| `DOCUMENT_DELETED` | 410 | Sửa hoặc tải một tài liệu đã xoá mềm |
| `DOCUMENT_STORAGE_ERROR` | 502 | R2 hoặc thư mục local gặp lỗi. Chi tiết chỉ được ghi vào log |

Database cũng tự chặn một số trường hợp:
- tên file có `/`, `\` hoặc ký tự điều khiển;
- số phiên bản nhảy cóc, hoặc sửa phiên bản cũ;
- bản ghi chỉ có `deleted = true` mà thiếu `deleted_at` / `deleted_by`;
- con trỏ phiên bản hiện tại trỏ vào một phiên bản không tồn tại.

## 10. Tham khảo

### Biến cấu hình

Có thể đặt trong `.env.local` (chỉ khi chạy profile `local`) hoặc qua biến môi trường.

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `DB_URL` / `DB_USERNAME` / `DB_PASSWORD` | `jdbc:postgresql://localhost:5432/club` / `club` / `club_local` | Kết nối PostgreSQL |
| `SERVER_PORT` | `8080` | Cổng HTTP |
| `JWT_SECRET` | có sẵn khi chạy `local`; **bắt buộc** ở mọi môi trường khác | Khoá ký JWT, tối thiểu 32 byte |
| `JWT_ACCESS_TOKEN_TTL` / `JWT_REFRESH_TOKEN_TTL` | `15m` / `30d` | Thời hạn token |
| `BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD` | `admin123@gmail.com` / `Admin123@` | Admin đầu tiên (chỉ profile `local`) |
| `DEMO_USER_PASSWORD` / `DEMO_DATA_ENABLED` | trống / `true` | Dữ liệu demo VJUA (chỉ profile `local`) |
| `RATE_LIMIT_MAX_REQUESTS` / `RATE_LIMIT_WINDOW` | `60` / `1m` | Giới hạn đăng nhập/đăng ký/refresh theo IP |
| `STORAGE_TYPE` | `local` | `local` hoặc `r2` (xem mục 9) |
| `STORAGE_LOCAL_ROOT` | `data/documents` | Thư mục chứa file khi dùng `local` |
| `R2_ENDPOINT` / `R2_BUCKET` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | trống | **Bắt buộc** khi `STORAGE_TYPE=r2` |
| `DOCUMENT_MAX_FILE_SIZE` / `DOCUMENT_MAX_UPLOAD_SIZE` | `20MB` / `21MB` | Kích thước file tối đa / giới hạn request multipart |
| `DOCUMENT_DOWNLOAD_URL_TTL` | `5m` | Thời hạn link presigned |

### Mô hình lỗi

Mọi lỗi trả về `application/problem+json` kèm trường `code` cố định. Lỗi của framework giữ đúng HTTP status (`NOT_FOUND`, `METHOD_NOT_ALLOWED`, `UNSUPPORTED_MEDIA_TYPE`, `VALIDATION_ERROR`). Khi hai request đồng thời cùng vi phạm ràng buộc duy nhất, request thua nhận `409` với cùng mã lỗi như lúc kiểm tra thông thường (ví dụ `EMAIL_ALREADY_EXISTS`). Người không có quyền global nhận `403` với ID không tồn tại, nên không dò được ID nào có thật.

### Tài liệu khác

- Cấu trúc module, quy ước (DTO, MapStruct, Lombok, `@RequirePermission`) và danh sách API: [README gốc](../../README.md)
- Database và migration: [docs/database/README.md](../../docs/database/README.md)
- OpenAPI contract: [docs/api/openapi.yaml](../../docs/api/openapi.yaml)
