# Bằng chứng QA Live E2E — Chỉ đạo Đoàn VJU/VNU, Đồng tổ chức Liên CLB & Tổng hợp Chiến dịch (V78 / Sprint 4)

- **Ngày thực thi:** 2026-12-09
- **Phạm vi PBI:** `PB-132`, `PB-133`, `PB-134`, `PB-135` (`TC-PB-132-01` .. `TC-PB-135-04`)
- **Môi trường kiểm thử cục bộ:** Spring Boot `V78` (`http://localhost:8080`, PostgreSQL 17.11) + Next.js 16.3.5 (`http://localhost:3001`)
- **Spec Playwright:** `frontend/e2e/directives-collab-evidence.spec.ts` (`frontend/playwright.evidence.config.ts`)
- **Thư mục minh chứng cục bộ:** `/Users/admin/.gemini/antigravity/brain/19cb69c1-c277-4e33-8b0f-7b7d4e7a237b/scratch/qa-evidence-v77/`

---

## 1. Tổng hợp kết quả 5 Cổng kiểm định (Hard Gates)

| Gate | Hạng mục | Kết quả | Minh chứng lệnh chạy |
|---|---|---|---|
| **Gate 1** | Flyway `V78`, 7 quyền RBAC, 16 edge cases | **PASS** | `MigrationScriptTest`, `DirectiveWorkflowAndRbacTest`, `EventCoHostAndCampaignRollupTest`, `EventApprovalAndCsvImportTest`, `ClubFinanceServiceImplTest`, `TaskServiceImplTest`, `EventServiceImplTest` — 100% GREEN |
| **Gate 2** | OpenAPI 3.1 & API Catalog (`293 APIs`) | **PASS** | `test_contract.py` **16/16 OK**; `ContractDocumentsTest` PASS; `SecurityAndInputBoundsTest` PASS |
| **Gate 3** | UI/UX Clean, 60/30/10, 4px rem, VI/EN/JA | **PASS** | `pnpm test` **184/184 PASS**; `pnpm typecheck` 0 errors; `pnpm build` exit 0 |
| **Gate 4** | Live Playwright E2E `.png` + `.webm` (4 viewports) | **PASS** | **3/3 PASS (52.8s)** — **23 ảnh `.png`**, **8 video `.webm`**, `Max overflow = 0px`, `consoleErrors = 0`, `pageErrors = 0` |
| **Gate 5** | ADR-008 + QA Evidence + Google Drive Sprint 4 Sync | **PASS** | Đồng bộ Backlog (`178 PBIs / 724 TCs`), SRS VI/EN, M03/M04, Meeting Minutes, Master Menu |

---

## 2. Kết quả chi tiết từng kịch bản E2E (Ảnh & Video)

| Story | PBI | Thời gian | Video `.webm` | Kết quả |
|---|---|---|---|---|
| **US-11** Top-Down Directive VJU/VNU -> Club Accept -> Report -> Evaluate & Auto-Complete | `PB-132`, `PB-135` | 15.4s | `US11_Part1_DOANVJU_Issue_1440x900.webm` (2.1 MB)<br>`US11_Part2_VJUA_AcceptReport_1440x900.webm` (1.8 MB)<br>`US11_Part3_DOANVJU_Evaluate_1440x900.webm` (1.6 MB) | **PASS** |
| **US-12** Inter-Club 2-Way Collab (`BIGHEART` mời `VAC` & `HASUKO` -> `VAC` chấp nhận -> `HASUKO` từ chối có lý do >= 10 ký tự) | `PB-133` | 9.8s | `US12_InterClub_Collab_1440x900.webm` (2.7 MB) | **PASS** |
| **US-13** Campaign Fundraising Roll-up (`3.500.000 ₫` APPROVED vs `1.250.000 ₫` PENDING), Báo cáo VNU & Xếp loại, Checkbox Quỹ chiến dịch + 4 Viewports | `PB-134`, `PB-135` | 27.2s | `US13_Campaign_And_Report_1440x900.webm` (2.3 MB)<br>`US13_Responsive_768x1024.webm` (1.2 MB)<br>`US13_Responsive_390x844.webm` (683 KB)<br>`US13_Responsive_320x667.webm` (564 KB) | **PASS** |

---

## 3. Kiểm định Đa màn hình (4 Viewports Responsive Matrix)

| Viewport | Màn hình kiểm tra | Horizontal Overflow | Console Errors | Page Errors |
|---|---|---|---|---|
| `1440×900` (Desktop) | Danh sách chỉ đạo, Modal soạn thảo, Chi tiết & Nghiệm thu, Đồng tổ chức, Tổng hợp chiến dịch, Báo cáo VNU, Modal Tài chính | `0px` | `0` | `0` |
| `768×1024` (Tablet) | Kế hoạch chỉ đạo, Đồng tổ chức & Chiến dịch, Báo cáo VNU & Xếp loại | `0px` | `0` | `0` |
| `390×844` (Mobile) | Kế hoạch chỉ đạo, Đồng tổ chức & Chiến dịch, Báo cáo VNU & Xếp loại | `0px` | `0` | `0` |
| `320×667` (Compact Mobile) | Kế hoạch chỉ đạo, Đồng tổ chức & Chiến dịch, Báo cáo VNU & Xếp loại | `0px` | `0` | `0` |

---

## 4. Lỗi thực tế phát hiện & khắc phục ngay trong quá trình Live E2E

1. **PostgreSQL JPQL `LOWER(NULL)` & Implicit INNER JOIN (`YouthUnionDirectiveRepository`):** Truy vấn lọc `academicTerm` khi `NULL` và `d.ownerDepartment.id` khi `ownerDepartment` rỗng gây lỗi 500 trên PostgreSQL 17. Đã chuyển sang `LEFT JOIN d.ownerDepartment od` và so sánh trực tiếp `d.academicTerm = :academicTerm` đã chuẩn hóa.
2. **Dropdown Sự kiện trong Modal Tài chính (`ClubFinanceTab`):** Khi `ClubManagementView` không truyền prop `events`, dropdown chọn sự kiện bị rỗng khiến checkbox `"Gây quỹ chiến dịch"` không hiện. Đã bổ sung fallback query `apiModel.clubEvents(clubId, { limit: 100 })` trong `ClubFinanceTab.tsx` (vẫn < 400 dòng).
3. **Trùng phiên bản Migration `V77`:** Trong quá trình tích hợp song song với nhánh `V77__club_dues_and_interview_rubric.sql`, migration mới được đánh số chuẩn hóa sang `V78__youth_union_directives_and_collab.sql`, đảm bảo chuỗi `V1..V78` thông suốt 100%.
