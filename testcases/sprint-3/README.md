# Sprint 3 — Quản lý Sự kiện, Khóa bi quan CTV, Giao Nhiệm vụ, Subtask 1 cấp & Cảnh báo Quá hạn

> **Tóm tắt nhanh**: **23 PBI** · **127 Test Cases** (**127 Pass** — 86 TC gốc + **41 TC bổ sung QA ngày 01/12/2026**) · **11/11 Bug Đã đóng** · **19 API Endpoints** trong Postman Collection riêng.

## 1. Chạy Test Nhanh cho riêng Sprint 3

```bash
# 1) Chạy kiểm tra tự động Testcase + OpenAPI Contract + Postman của riêng Sprint 3 (< 1 giây)
./testcases/run-sprint-tests.sh sprint-3
# hoặc chạy trực tiếp bằng Python unittest:
python3 -m unittest discover -s testcases/sprint-3 -p "test_*.py" -v

# 2) Chạy thêm Live HTTP Smoke Test của Sprint 3 lên môi trường Local / Staging / Production
./testcases/run-sprint-tests.sh sprint-3 --live https://api.vju-club.all1.vn

# 3) Chạy đúng bộ Backend JUnit/Testcontainers & Frontend Unit Tests của Sprint 3 (khi trỏ vào thư mục code chính)
./testcases/run-sprint-tests.sh sprint-3 --repo /duong/dan/toi/club-basic-vju
```

### Lệnh Backend & Frontend tương ứng của Sprint 3

- **Backend Maven (`backend/springboot`)**:
  ```bash
  ./mvnw test -Dtest=PhaseThreeAcceptanceTest,PhaseThreeOperationsApiTest,PhaseThreeQaSupplementTest,FlowHardeningApiTest,AuthApiTest
  ```
- **Frontend Unit Tests (`frontend`)**:
  ```bash
  node --import ./tests/register-alias.mjs --test tests/phase34.test.ts tests/phase3-qa-supplement.test.ts tests/event-internal-and-tasks.test.ts tests/task-kanban.test.ts tests/profile-and-event-search.test.ts tests/auth-form.test.ts tests/color-system-60-30-10.test.ts
  ```
- **Cổng kiểm tra đầy đủ (hồi quy toàn hệ thống)**:
  ```bash
  cd backend/springboot && ./mvnw test
  cd frontend && pnpm run lint && pnpm exec next typegen && pnpm run typecheck && pnpm test && pnpm run build
  ```
  > `pnpm exec next typegen` sinh `.next/types` (khai báo `LayoutProps`/`PageProps`) để `tsc --noEmit` không báo lỗi `TS2304: Cannot find name 'LayoutProps'` trên máy chưa từng chạy `next dev`/`next build`.
- **Postman Collection riêng cho Sprint 3**: [`sprint-3.postman.json`](./sprint-3.postman.json)

---

## 2. Các File Testcase Đã Chia Nhỏ Theo Cụm Nghiệp Vụ (`modules/`)

| Cụm chức năng kiểm thử                                                                                                     | Đường dẫn file                           |           Quy mô            | Trạng thái |
| :------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------- | :-------------------------: | :--------: |
| [Khởi tạo, Cập nhật, Hủy & Khám phá Sự kiện cho Sinh viên / CTV](./modules/01-events-lifecycle.md)                         | `./modules/01-events-lifecycle.md`       | **25 TC** (16 + 9 bổ sung)  | 25/25 Pass |
| [Mở / Đóng cổng đăng ký, Khóa bi quan, Cổng CTV ngoài CLB & Quản lý người tham gia](./modules/02-registrations-and-ctv.md) | `./modules/02-registrations-and-ctv.md`  | **45 TC** (29 + 16 bổ sung) | 45/45 Pass |
| [Giao nhiệm vụ, Phân rã Subtask 1 cấp, Cập nhật tiến độ % & Cờ quá hạn](./modules/03-tasks-subtasks-overdue.md)            | `./modules/03-tasks-subtasks-overdue.md` | **42 TC** (27 + 15 bổ sung) | 42/42 Pass |
| [Làm rõ nghiệp vụ (PB-57, PB-58), Migration V21 & Kiểm thử E2E biên deadline](./modules/04-spike-migration-e2e.md)         | `./modules/04-spike-migration-e2e.md`    | **15 TC** (14 + 1 bổ sung)  | 15/15 Pass |

- **Bảng tổng hợp toàn bộ 127 Test Cases của Sprint 3**: [`sprint-3-testcases.md`](./sprint-3-testcases.md)
- **Nhật ký lỗi & Retest của Sprint 3 (11 bản ghi)**: [`sprint-3-bugs.md`](./sprint-3-bugs.md)

---
