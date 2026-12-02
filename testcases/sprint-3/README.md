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

## 3. Đợt Bổ sung Kiểm thử QA Phase 3 (01/12/2026)

Đợt này bổ sung **41 Test Cases** (mã nối tiếp từng PBI, ví dụ `TC-PB-21.1-05` → `TC-PB-21.1-08`) cho các ca **biên, phân quyền chéo CLB/Ban và chuyển trạng thái sai** mà bộ `PhaseThreeAcceptanceTest`, `PhaseThreeOperationsApiTest`, `FlowHardeningApiTest` chưa bao phủ. Toàn bộ đã được đồng bộ vào tab **Kiểm thử & E2E** của `Product Backlog - Sprint 3.xlsx` (cột _Evidence_ ghi rõ file, method và số dòng).

### 3.1. Mã nguồn kiểm thử mới (repo `club-basic-vju`)

| Tầng                                             | File                                                                                        | Số test | Ghi chú                                                                       |
| :----------------------------------------------- | :------------------------------------------------------------------------------------------ | :-----: | :---------------------------------------------------------------------------- |
| Backend (JUnit 5 + Testcontainers PostgreSQL 16) | `backend/springboot/src/test/java/com/vju/club/integration/PhaseThreeQaSupplementTest.java` |  **8**  | Kế thừa `ApiIntegrationTest`, gọi API thật qua MockMvc + phiên `CLUB_SESSION` |
| Frontend (Node test runner)                      | `frontend/tests/phase3-qa-supplement.test.ts`                                               | **11**  | Kiểm thử helper form, bộ lọc, kanban, wrapper API và thông báo lỗi tiếng Việt |

| Test method (Backend)                                              |  Dòng   | TC bao phủ                                                                            |
| :----------------------------------------------------------------- | :-----: | :------------------------------------------------------------------------------------ |
| `eventCreationGuardsPermissionTimesInitialStatusAndAudit`          |  45–84  | `TC-PB-21.1-05` → `TC-PB-21.1-08`                                                     |
| `eventUpdateIsClubScopedRejectsInvalidChangesAndIsAudited`         | 88–119  | `TC-PB-21.2-05`, `TC-PB-21.2-06`                                                      |
| `eventLifecycleOpenCloseReopenCancelKeepsRegistrationHistory`      | 123–172 | `TC-PB-21.3-05`, `TC-PB-21.3-06`, `TC-PB-22.1-04`, `TC-PB-22.2-05`                    |
| `registrationRejectsDuplicatesWrongParticipantTypeAndKeepsHistory` | 176–223 | `TC-PB-23.1-05` → `07`, `TC-PB-23.2-04`, `05`, `TC-PB-24.1-05`, `06`, `TC-PB-24.2-04` |
| `registrationListAndUpdatesArePermissionScopedPerEvent`            | 227–277 | `TC-PB-21.5-05`, `TC-PB-25.1-05` → `07`, `TC-PB-25.2-05`, `06`                        |
| `taskCreationValidatesClubDepartmentEventParentAndDeadline`        | 281–340 | `TC-PB-26.1-04` → `06`, `TC-PB-26.2-05`                                               |
| `taskReassignmentDeadlinePriorityAndProgressTransitionGuards`      | 344–407 | `TC-PB-27.1-05`, `TC-PB-27.2-05`, `06`, `TC-PB-28.2-05` → `07`                        |
| `taskListFiltersDepartmentScopeOverdueAliasAndPersonalList`        | 411–482 | `TC-PB-28.1-05`, `06`, `TC-PB-29-05` → `07`                                           |

| Test (Frontend)                                                  |  Dòng   | TC bao phủ                       |
| :--------------------------------------------------------------- | :-----: | :------------------------------- |
| `PB-21.1: toCreateEventPayload …`                                |  53–76  | `TC-PB-21.1-06`                  |
| `PB-21.1 / PB-21.5: event scope label …`                         |  79–85  | `TC-PB-21.1-07`, `TC-PB-21.5-05` |
| `PB-21.2: toEventFormValues round-trips …`                       | 88–113  | `TC-PB-21.2-06`                  |
| `PB-22.2: registration lock respects exact deadline boundary …`  | 116–124 | `TC-PB-22.2-06`                  |
| `PB-23.1 / PB-23.2 / PB-24.1: register & cancel …`               | 127–141 | `TC-PB-23.2-04`, `TC-PB-24.1-06` |
| `PB-25.1: participant list filter …`                             | 144–154 | `TC-PB-25.1-07`                  |
| `PB-26.1: task draft requires title, deadline and assignee …`    | 157–170 | `TC-PB-26.1-04`, `TC-PB-26.1-06` |
| `PB-27.1: assignee candidates de-duplicate …`                    | 173–187 | `TC-PB-27.1-05`                  |
| `PB-28.2: kanban guards owner-only moves …`                      | 190–208 | `TC-PB-28.2-05`, `TC-PB-28.2-06` |
| `PB-29 / PB-28.1: task filters send status, assignee, overdue …` | 211–232 | `TC-PB-28.1-05`, `TC-PB-29-07`   |
| `Phase 3 backend error codes … map to Vietnamese guidance`       | 235–260 | `TC-PB-23.1-05`, `TC-PB-45-05`   |

### 3.2. Kết quả hồi quy ngày 01/12/2026 (`TC-PB-45-05`)

| Cổng kiểm tra             | Lệnh                                           |                     Kết quả                      |
| :------------------------ | :--------------------------------------------- | :----------------------------------------------: |
| Backend trước khi bổ sung | `./mvnw test`                                  |                   867/867 Pass                   |
| Backend sau khi bổ sung   | `./mvnw test`                                  | **875/875 Pass** (123 test class, BUILD SUCCESS) |
| Frontend lint             | `pnpm run lint`                                |                      0 lỗi                       |
| Frontend typecheck        | `pnpm exec next typegen && pnpm run typecheck` |                       Pass                       |
| Frontend unit test        | `pnpm test`                                    |        **174/174 Pass** (163 cũ + 11 mới)        |
| Frontend build            | `pnpm run build`                               |                    Thành công                    |

- Không phát hiện lỗi sản phẩm mới trong phạm vi Phase 3 → **không phát sinh bản ghi `BUG-P3-*` mới** ([`sprint-3-bugs.md`](./sprint-3-bugs.md) giữ nguyên 11 bản ghi).
- Lưu ý môi trường: `pnpm run typecheck` báo `TS2304: Cannot find name 'LayoutProps'` nếu thư mục `.next/types` chưa được sinh — đây là lỗi môi trường, khắc phục bằng `pnpm exec next typegen` trước khi typecheck.
