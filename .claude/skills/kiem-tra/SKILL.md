---
name: kiem-tra
description: Chạy các cổng kiểm tra bắt buộc của VJU ClubHub (hợp đồng API, lint, typecheck, test frontend, test backend). Dùng sau khi sửa code, trước khi commit hoặc mở PR, hoặc khi người dùng bảo "kiểm tra", "chạy test".
---

# Kiểm tra trước khi commit

```bash
.claude/skills/kiem-tra/scripts/gates.sh            # hợp đồng API + frontend, khoảng 1 phút
.claude/skills/kiem-tra/scripts/gates.sh --backend  # thêm toàn bộ test backend, 5-10 phút, cần Docker
```

- Chạy `--backend` ở chế độ nền. Trong lúc đó không sửa `backend/`, `docs/api/`: test đọc trực tiếp các tệp này nên kết quả sẽ sai.
- Chỉ sửa frontend thì không cần `--backend`. Đang sửa dở backend thì chạy một lớp: `./mvnw test -Dtest=TenLopTest`.
- Dòng `Surefire is going to kill self fork JVM` là vô hại. Xem `Tests run` và `BUILD`.
- Script gọi `npm run` thay vì `pnpm` vì pnpm trên máy hay lệch phiên bản với `packageManager`.

Báo đúng số test thực tế vừa chạy. Không chép số từ `docs/baseline/`, các số đó đã cũ.
