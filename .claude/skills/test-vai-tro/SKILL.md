---
name: test-vai-tro
description: Dựng VJU ClubHub trên localhost với database tạm và một tài khoản cho mỗi vai trò, rồi test bằng trình duyệt. Dùng khi cần test giao diện, test phân quyền, thử vai trò (Thủ quỹ, Trưởng ban, cán bộ Đoàn...) hoặc xác nhận một thay đổi chạy đúng.
argument-hint: "[vai trò hoặc tính năng cần test]"
---

# Test theo vai trò trên localhost

Cần test: $ARGUMENTS

## 1. Dựng

```bash
.claude/skills/test-vai-tro/scripts/stack.sh up
```

Mở `test-backend` rồi `test-frontend` bằng `preview_start`, sau đó tạo tài khoản:

```bash
.claude/skills/test-vai-tro/scripts/stack.sh accounts
```

Web: `http://localhost:3001`, API: `http://localhost:8080/api/v1`.

- Không dùng mục `backend` trong `.claude/launch.json` để test: nó trỏ tới cổng 5433, có thể là database của dự án khác.
- App chạy từ bản sao ở `/tmp/vju-test` vì macOS chặn tiến trình xem trước đọc `/Volumes`. Sửa code xong phải chạy lại `stack.sh sync`; sửa backend thì khởi động lại `test-backend`.

## 2. Tài khoản (mật khẩu `12345678`, chỉ có trong database tạm)

| Email | Vai trò |
|---|---|
| `admin@vju.club` | Quản trị hệ thống |
| `president@vju.club` | Chủ nhiệm BIGHEART, MONOZUKURI; Phó chủ nhiệm VJUA |
| `phochunhiem.t@vju.club` | Phó chủ nhiệm BIGHEART |
| `thuquy.t@vju.club`, `thuky.t@vju.club` | Thủ quỹ, Thư ký BIGHEART |
| `truongban.t@vju.club`, `phoban.t@vju.club` | Trưởng ban, Phó ban Truyền thông BIGHEART |
| `thanhvien.t@vju.club`, `ctv.t@vju.club` | Thành viên, Cộng tác viên BIGHEART |
| `bithu.t@vju.club`, `uyvien.t@vju.club` | Thường trực, Ủy viên Đoàn (DOANVJU) |
| `kiemnhiem.t@vju.club` | Ủy viên Đoàn kiêm Phó chủ nhiệm BIGHEART |
| `student@vju.club` | Sinh viên chưa vào CLB |

Hệ thống chỉ cho 15 lần đăng nhập mỗi phút. Bị trả 429 hoặc bị đẩy về trang đăng nhập khi đổi vai trò liên tục thì chờ một phút.

## 3. Test

1. Gọi API trước cho từng vai trò: việc được làm phải trả 2xx, việc bị cấm phải trả 403. Thử cả CLB khác và ban khác.
2. Rồi làm trọn luồng trên giao diện. Giữ nguyên giá trị mặc định của biểu mẫu: lỗi hay nằm ở đó.
3. Kiểm tra dữ liệu trả về, không chỉ mã trạng thái: vai trò cấp ban có nhận dữ liệu của ban khác không?
4. Kiểm tra ở cỡ điện thoại 375px: không tràn ngang, chữ không bị cắt.

Chỉ dùng các tài khoản này trên localhost. Trên vju-club.all1.vn thì chỉ xem, và người dùng tự đăng nhập.

## 4. Dọn

Dừng hai máy chủ bằng `preview_stop`, rồi:

```bash
.claude/skills/test-vai-tro/scripts/stack.sh down
```

Báo cáo: đã test vai trò nào, bằng giao diện hay chỉ API, lỗi nào có từ trước, phần nào chưa test.
