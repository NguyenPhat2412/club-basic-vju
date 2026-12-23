---
name: doi-api
description: Danh sách nơi phải sửa khi thêm hoặc đổi REST endpoint, DTO, quyền hay cột database của VJU ClubHub. Dùng trước khi viết controller, DTO, migration Flyway hoặc sửa OpenAPI/catalog.
---

# Thêm hoặc đổi API

Lý do và ràng buộc: `docs/decisions/ADR-003-*.md` (hợp đồng), `ADR-002-*.md` (phân quyền), `ADR-004-*.md` (dữ liệu).

## Phải sửa đủ

1. **Đường dẫn**: hằng số trong `common/ApiPaths.java`, controller không viết chuỗi URL.
2. **Quyền**: `@RequirePermission` hoặc `PermissionAuthorizationService` ở service. Dữ liệu trả về cũng phải lọc theo phạm vi: quyền cấp `DEPARTMENT` vẫn có `clubId` trong `findEffective`, nên lọc theo `clubId` thôi sẽ lộ dữ liệu ban khác.
3. **Giới hạn đầu vào**: `@Size`, `@Max` cho mọi tham số chuỗi, danh sách.
4. **OpenAPI**: `docs/api/openapi.yaml`, chép y hệt sang `backend/springboot/src/main/resources/api/phase1-openapi.yaml`. `x-permission` phải khớp catalog.
5. **Catalog**: `docs/api/catalog.yml`, chép y hệt sang `backend/springboot/src/main/resources/api/catalog.yml`.
6. **Bảng** trong `docs/api/README.md` và số endpoint trong `ContractDocumentsTest`.
7. **Frontend**: `src/lib/api/routes.ts`, `src/api/`, `src/types/`, `src/lib/api/query-keys.ts`. Chữ mới trên giao diện thêm vào `src/i18n/` cho EN và JA.

## Database

- Tạo `V<số tiếp theo>__*.sql`, không sửa migration cũ. Xem số lớn nhất trên `origin/main`, vì nhánh khác có thể đã dùng số kế tiếp.
- Khoá ngoại mới cần index.

## Test

- Câu truy vấn mới phải có test kế thừa `ApiIntegrationTest` (PostgreSQL thật). Mock không bắt được lỗi SQL.
- Test cả người không có quyền, CLB khác và ban khác.

Xong thì dùng skill `kiem-tra` với `--backend`.
