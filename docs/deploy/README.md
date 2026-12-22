# Triển khai và sao lưu

| Thành phần | Production | Staging (tách DB riêng) |
|---|---|---|
| Frontend | https://vju-club.all1.vn → `127.0.0.1:3110` | https://staging.vju-club.all1.vn → `127.0.0.1:3111` |
| Backend | https://api.vju-club.all1.vn → `127.0.0.1:8110` | https://staging.vju-club.all1.vn/api/v1 → `127.0.0.1:8111` |
| Máy chủ | `prod02.vju.ac.vn` (Virtualmin, tài khoản `vju-club`), mã nguồn ở `~/prod`, ra ngoài qua Cloudflare Tunnel | VPS `root@160.22.123.184`, Ubuntu 24.04, `/srv/vju-club-stagging` |

> Production chuyển sang prod02 từ 16/12/2026. Các lệnh `ssh root@160.22.123.184 … /srv/vju-club/…` bên dưới viết cho máy cũ, **không** tác động tới production hiện tại.
>
> `api.vju-club.all1.vn` vẫn trỏ DNS về VPS cũ và được chuyển tiếp từ đó, nên chưa được tắt VPS cũ.

nginx trên VPS staging (`deploy/nginx/vju-club.conf` và `deploy/nginx/vju-club-stagging.conf`) nhận HTTPS (Let's Encrypt, certbot tự gia hạn) rồi chuyển vào từng cụm Docker Compose độc lập (`deploy/compose.prod.yml`: postgres, redis, backend, frontend).

## Deploy

```bash
deploy/deploy-stagging.sh             # đẩy HEAD hiện tại lên https://staging.vju-club.all1.vn
deploy/deploy-stagging.sh root@160.22.123.184 <git-ref>
```

### Production (prod02)

prod02 nằm trong mạng nội bộ, nên máy chủ tự kéo bản mới thay vì để GitHub SSH vào:

1. Push `main` → workflow *Deploy Production* chạy test backend và frontend.
2. Test đạt → workflow chuyển nhánh `production` tới commit đó. Không push tay vào nhánh này.
3. Cron trên prod02 chạy `deploy/pull-deploy.sh` mỗi 2 phút: thấy commit mới thì sao lưu database, build, chờ backend khoẻ rồi mới đổi frontend.
4. Workflow chờ `https://vju-club.all1.vn/version.txt` trả đúng commit rồi mới báo thành công.

Cài một lần trên prod02 (sau khi nhánh `production` đã có):

```bash
cd ~/prod && git fetch --depth 1 origin production && git checkout FETCH_HEAD -- deploy/pull-deploy.sh
(crontab -l; echo '*/2 * * * * $HOME/prod/deploy/pull-deploy.sh >> $HOME/logs/deploy.log 2>&1') | crontab -
```

Xem log: `tail ~/logs/deploy.log`. Build lỗi thì không tự thử lại; chạy `~/prod/deploy/pull-deploy.sh --force`. Sao lưu tự động lúc 02:00 UTC, lưu ở `~/backups/db`.

### Script staging

Script đóng gói commit bằng `git archive`, gửi qua SSH (chỉ dùng SSH key) vào `/srv/vju-club/releases/next`, build và khởi động lại, rồi đổi `next` → `current` (bản cũ giữ ở `previous`). Mỗi lần deploy cũng cài lại script sao lưu và lịch cron.

Biến môi trường nằm ở `/srv/vju-club/deploy/.env` (quyền 600, không commit). Mẫu: `deploy/.env.production.example`.

## Đăng nhập bằng Google (email sinh viên @st.vju.ac.vn)

Email `@st.vju.ac.vn` chạy trên Google Workspace của trường. Khi bật tính năng:

- Sinh viên bấm **"Đăng nhập bằng Google"** và dùng chính tài khoản email trường; hệ thống không lưu mật khẩu của họ.
- Sinh viên **tự đăng ký**: trang `/register` có nút **"Đăng ký bằng Google"**, tạo một tài khoản sinh viên thường (họ tên, ảnh lấy từ Google; mã sinh viên lấy từ phần trước `@` nếu là dãy số) và đăng nhập luôn. Tài khoản mới không có vai trò hay CLB nào; muốn vào CLB thì nộp đơn, CLB duyệt là thành thành viên.
- Nút **"Đăng nhập bằng Google"** không tạo tài khoản: email chưa đăng ký được chuyển sang trang đăng ký.
- Muốn đóng đăng ký (chỉ email admin đã tạo mới vào được) thì đặt `GOOGLE_CREATE_ACCOUNTS=false`.
- Email `@st.vju.ac.vn` không đăng nhập được bằng ô mật khẩu nữa. Admin và cán bộ (email khác) vẫn đăng nhập bằng mật khẩu như cũ.
- Admin vẫn có thể tạo trước tài khoản sinh viên (không cần mật khẩu). Tài khoản có mã sinh viên phải dùng email `@st.vju.ac.vn`.
- Lần đăng nhập đầu, tài khoản được gắn với Google ID của sinh viên; về sau một tài khoản Google khác dùng lại cùng địa chỉ sẽ bị chặn.

### Tạo OAuth Client ID (làm một lần)

1. Vào https://console.cloud.google.com, tạo (hoặc chọn) một project.
2. **APIs & Services → OAuth consent screen**: chọn *External* (hoặc *Internal* nếu project nằm trong Google Workspace của VJU), điền tên ứng dụng "VJU ClubHub" và email hỗ trợ. Không cần thêm scope nào ngoài mặc định (email, profile, openid).
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**, loại **Web application**.
4. Ở **Authorized JavaScript origins** thêm `https://vju-club.all1.vn` (và `http://localhost:3000` nếu muốn thử ở máy). Không cần *redirect URI*.
5. Chép **Client ID** (dạng `…apps.googleusercontent.com`). Client secret **không** dùng tới.

Client ID là thông tin công khai (trình duyệt nào cũng thấy). Đừng nhầm với *mật khẩu ứng dụng* của Gmail (16 chữ cái), thứ đó không dùng ở đây và không được dán vào cấu hình.

### Bật trên VPS

```bash
ssh root@160.22.123.184
nano /srv/vju-club/deploy/.env        # thêm: GOOGLE_CLIENT_ID=<client id>
cd /srv/vju-club/releases/current/deploy && docker compose -f compose.prod.yml --env-file /srv/vju-club/deploy/.env up -d backend
```

Kiểm tra: `curl https://api.vju-club.all1.vn/api/v1/auth/google/config` trả `"enabled":true`. Để tắt, xoá giá trị `GOOGLE_CLIENT_ID` rồi khởi động lại backend. `GOOGLE_ALLOWED_DOMAINS` (mặc định `st.vju.ac.vn`) nhận nhiều tên miền, ngăn cách bằng dấu phẩy.

> **Cập nhật (`V41` / `V43`):** Quản trị viên (`SYSTEM_ADMIN`) có thể cấu hình hoặc ghi đè trực tiếp **Facebook OAuth**, **AI Gateway**, **Google Sign-In**, **SMTP OTP** và **chu kỳ đồng bộ Facebook tự động** ngay tại màn hình **`/settings`** (khoá bí mật được mã hoá **AES-256-GCM** trong `system_settings`, có hiệu lực tức thì không cần sửa `.env` hay khởi động lại container; để trống trường nào sẽ dùng mặc định từ `.env`).

## Tích hợp Fanpage Facebook (OAuth 1 chạm & Đồng bộ tự động)

1. Vào **Meta for Developers** (https://developers.facebook.com) → chọn Ứng dụng của VJU ClubHub:
   - **Cài đặt ứng dụng → Thông tin cơ bản (*App Settings → Basic*):** thêm `staging.vju-club.all1.vn`, `vju-club.all1.vn` và `api.vju-club.all1.vn` vào **App Domains**; khai báo **Website Site URL** tương ứng.
   - **Facebook Login for Business → Cài đặt (*Settings*):** thêm đủ các **Valid OAuth Redirect URIs**:
     - Staging: `https://staging.vju-club.all1.vn/api/v1/integrations/facebook/oauth/callback`
     - Production: `https://api.vju-club.all1.vn/api/v1/integrations/facebook/oauth/callback`
2. Đăng nhập quyền `SYSTEM_ADMIN` vào trang **`/settings`** → mục **Tích hợp bên ngoài & Biến môi trường (.env) → Facebook OAuth & Graph API**:
   - Nhập `Facebook App ID`, `Facebook App Secret`, `Valid OAuth Redirect URI`, `Frontend Base URL` và bật **Tự động đồng bộ Fanpage Facebook định kỳ** (mặc định `60 phút`, phạm vi `15..1440 phút`).
   - Bấm **Lưu cài đặt** và xác nhận huy hiệu chuyển sang **`OAuth sẵn sàng`**.
3. Backend đã bật **Graceful Shutdown** (`server.shutdown=graceful`, `timeout-per-shutdown-phase=25s`) và các thread pool riêng (`vjuTaskScheduler` 4 luồng, `integrationTaskExecutor`, `mailTaskExecutor`) để khi deploy mới không làm gián đoạn tác vụ đồng bộ Facebook hay gửi email đang chạy dở.

## Sao lưu database

- Lịch: **02:30 hằng ngày** (`/etc/cron.d/vju-club-backup`), log ở `/var/log/vju-club-backup.log`.
- Nơi lưu: `/srv/vju-club/backups/db/`, chỉ root đọc được.
  - `daily/`: mỗi ngày một bản, giữ 14 ngày.
  - `weekly/`: bản Chủ nhật, giữ 8 tuần.
- Mỗi bản là `pg_dump` dạng custom, được `pg_restore --list` kiểm tra đọc được trước khi lưu. Ghi ra file tạm rồi mới đổi tên, nên không bao giờ để lại bản dở dang. Dừng nếu ổ đĩa còn dưới 1 GB.

Sao lưu ngay bằng tay:

```bash
ssh root@160.22.123.184 /srv/vju-club/bin/backup-db.sh
```

Kiểm tra một bản có khôi phục được không (khôi phục vào database tạm, in số dòng, rồi xoá; không đụng dữ liệu thật):

```bash
ssh root@160.22.123.184 '/srv/vju-club/bin/restore-db.sh "$(ls -t /srv/vju-club/backups/db/daily/*.dump | head -1)" --check'
```

Khôi phục thật (tự sao lưu database hiện tại trước, dừng backend, thay database, bật lại backend; phải gõ `restore` để xác nhận):

```bash
ssh -t root@160.22.123.184 /srv/vju-club/bin/restore-db.sh /srv/vju-club/backups/db/daily/<file>.dump --replace
```

**Giới hạn:** các bản sao lưu đang nằm trên cùng VPS. Chúng cứu được khi lỡ xoá dữ liệu hoặc migration hỏng, nhưng **không** cứu được nếu mất cả VPS. Nên chép thêm ra ngoài (ví dụ một bucket R2 riêng với key riêng chỉ có quyền ghi) sau khi đã đổi key R2 hiện tại. File tài liệu người dùng tải lên nằm trên R2, không nằm trong bản sao lưu này.
