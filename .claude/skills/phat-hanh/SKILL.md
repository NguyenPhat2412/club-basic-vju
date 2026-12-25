---
name: phat-hanh
description: Commit, mở PR, gộp và theo dõi triển khai VJU ClubHub lên vju-club.all1.vn.
argument-hint: "[commit | pr | gop]"
disable-model-invocation: true
---

# Phát hành

Bước người dùng yêu cầu: $ARGUMENTS. Chỉ làm tới bước đó.

1. **Kiểm tra** bằng skill `kiem-tra`, thêm `--backend` nếu có sửa backend.
2. **Commit** trên nhánh riêng tạo từ `origin/main` mới nhất. Chỉ thêm đúng tệp của thay đổi; không đưa `report-*` hay tệp lạ vào.
3. **PR** vào `main`: nội dung, migration nếu có, test đã chạy, phần chưa test.
4. **Gộp**: repo chỉ cho rebase, `main` cần một lượt duyệt. Bỏ qua lượt duyệt bằng quyền admin chỉ khi người dùng đồng ý rõ cho chính PR đó, và CI của commit cuối đã đạt:

   ```bash
   gh pr merge <số> --rebase --admin --match-head-commit <sha đã đạt CI>
   ```

5. **Triển khai**: gộp vào `main` là lên trang thật, không có bước xác nhận nữa. Theo dõi workflow *Deploy Production*. Xong khi `https://vju-club.all1.vn/version.txt` trả đúng commit.
6. **Kiểm tra trang thật, chỉ xem**: `/home`, `/clubs`, `/events`, `/login` trả 200; API cần đăng nhập trả 401.

Triển khai lỗi: xem `docs/deploy/README.md`.
