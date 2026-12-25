# ADR-008: Cơ chế Chỉ đạo từ Đoàn Thanh niên VJU/VNU, Phối hợp Liên CLB 2 Chiều & Tổng hợp Chiến dịch Gây quỹ

- **Trạng thái:** Accepted & Deployed (Sprint 4 — Migration `V78`)
- **Ngày:** 2026-12-09
- **Phạm vi:** Backend (`Spring Boot`, `PostgreSQL / Flyway V78`), OpenAPI 3.1 (`293 APIs`), Frontend (`Next.js`, VI/EN/JA), RBAC phân cấp Đoàn – Ban – CLB

---

## 1. Bối cảnh & Yêu cầu nghiệp vụ (từ trao đổi Đoàn TNCS HCM VJU)

Các câu lạc bộ sinh viên tại VJU vận hành trực thuộc Đoàn Thanh niên Trường Đại học Việt Nhật (`DOANVJU`) và phục vụ hai luồng hoạt động chính:
1. **Hoạt động thường niên cấp Đoàn TNCS HCM VJU (`VJU_ANNUAL`)** và **công văn/chỉ đạo từ Đoàn – Hội ĐHQGHN (`VNU_DIRECTIVE`)**: Thành viên BCH Đoàn phụ trách mảng lập kế hoạch chỉ đạo và đẩy trực tiếp về các CLB phụ trách triển khai, theo dõi tiếp nhận, nhắc hạn và nghiệm thu xếp loại.
2. **Phối hợp liên CLB đồng tổ chức (`event_co_hosts` 2 chiều)** và **Gây quỹ chiến dịch chung**: Sau khi nhận nhiệm vụ hoặc khởi xướng hoạt động, một CLB chủ trì (VD: `BIGHEART`) có thể mời các CLB khác (VD: `VAC` thiết kế set quà Giáng sinh, `HASUKO` làm bánh gây quỹ) cùng đồng tổ chức và tổng hợp số liệu tham gia + kinh phí gây quỹ về chiến dịch cha (Mùa Hè Xanh, Mùa Đông Ấm).

---

## 2. Quyết định kiến trúc

### 2.1. Tận dụng kiến trúc sẵn có, mở rộng sạch qua Flyway `V78`
- **Không tạo bảng trùng lặp** với hệ thống sự kiện (`events`), công việc (`tasks`) và sổ thu-chi (`club_finance_transactions`).
- Bổ sung 2 bảng mới có index đầy đủ trên mọi khóa ngoại (`DatabaseConstraintsTest` PASS):
  - `youth_union_directives` (`code`, `source_type`, `external_ref_no`, `owner_department_id`, `owner_user_id`, `campaign_event_id`, `attachment_document_id`, `academic_term`, `due_at`, `status`, `reminder_sent_at`).
  - `directive_club_assignments` (`directive_id`, `club_id`, `status`, `linked_event_id`, `club_note`, `report_summary`, `report_url`, `evaluation_rating`, `evaluation_score`, `evaluation_note`, timestamps).
- Nâng cấp `event_co_hosts` thành quy trình đồng tổ chức **2 chiều** (`INVITED -> ACCEPTED | DECLINED | REMOVED`, bổ sung `role_note`, `response_note`, `invited_by`, `responded_by`, `responded_at`).
- Mở rộng:
  - `events`: `source_type` (`CLUB_INITIATIVE | VJU_ANNUAL | VNU_DIRECTIVE`), `directive_id`.
  - `tasks`: `assigned_club_id` (giao đầu việc liên CLB cho CLB đồng tổ chức đã `ACCEPTED`).
  - `club_finance_transactions`: `is_campaign_contribution` (đánh dấu khoản `INCOME` đóng góp vào tổng quỹ chiến dịch cha).
  - `ck_audit_logs_resource_type`: bổ sung `DIRECTIVE`, `EVENT_CO_HOST`.

### 2.2. RBAC phân cấp chặt chẽ (`YouthUnionAuthorizationSupport`)
- Bổ sung **7 quyền mới**: `directive.view`, `directive.create`, `directive.manage`, `directive.evaluate`, `directive.respond`, `event.approve`, `event.cohost`.
- **Chốt chặn miền tổ chức (`DOANVJU`-only domain guard):** Ngay cả khi user có quyền ở CLB thường (VD: `VJUA`), chỉ cán bộ thuộc `DOANVJU` hoặc `SYSTEM_ADMIN` mới được tạo/ban hành/điều chỉnh/hủy/nghiệm thu kế hoạch chỉ đạo hoặc xem báo cáo tổng hợp toàn trường (`403` nếu vi phạm).
- **Ủy quyền đồng tổ chức chỉ khi `ACCEPTED`:** CLB ở trạng thái `INVITED`, `DECLINED` hoặc `REMOVED` không có quyền đăng ký/điểm danh sự kiện, tạo đầu việc hay gắn giao dịch tài chính của sự kiện chủ trì.

### 2.3. 16 Trường hợp ngoại lệ được khóa cứng ở Backend & Verified
1. Chỉ `DOANVJU` / `SYSTEM_ADMIN` tạo và ban hành kế hoạch (`403` với CLB thường).
2. Không cho phép phân công `DOANVJU` làm CLB thực thi cấp dưới (`400`).
3. Ban hành kế hoạch rỗng không có CLB nào bị chặn (`400`).
4. Cross-club isolation: CLB chỉ thấy kế hoạch được giao cho mình (không thấy `DRAFT`, không thấy kế hoạch CLB khác).
5. CLB đề xuất điều chỉnh (`DECLINED`) bắt buộc nhập lý do >= 10 ký tự.
6. BCH Đoàn yêu cầu bổ sung khi nghiệm thu (`approved=false`) bắt buộc ghi nhận xét >= 10 ký tự và đẩy trạng thái về `IN_PROGRESS`.
7. Khi mọi phân công không bị rút đều đạt `EVALUATED`, kế hoạch tự động chuyển `COMPLETED`.
8. Hủy kế hoạch tự động rút (`WITHDRAWN`) các phân công chưa nghiệm thu nhưng bảo toàn phân công đã `EVALUATED`.
9. Hủy/xóa sự kiện liên kết tự động tháo `linked_event_id` và hoàn trạng thái phân công về `ACCEPTED`.
10. Không cho phép tự mời chính CLB chủ trì làm đồng tổ chức hoặc mời trùng CLB đang `INVITED`/`ACCEPTED`.
11. Từ chối lời mời đồng tổ chức bắt buộc nhập lý do >= 10 ký tự.
12. `event_co_hosts` chỉ cấp quyền thao tác sự kiện/công việc/tài chính khi `status = ACCEPTED`.
13. Rút đồng tổ chức (`REMOVED`) hoặc thu hồi tự động ngắt quyền và gỡ gán đầu việc chưa hoàn thành (`assigned_club_id = NULL`).
14. Tổng hợp gây quỹ chiến dịch tách bạch hoàn toàn `APPROVED` vs `PENDING`, chỉ tính `INCOME` có `is_campaign_contribution = TRUE`.
15. Thống kê người tham gia chiến dịch chống đếm trùng bằng `COUNT(DISTINCT user_id)` trên toàn bộ cây chiến dịch cha + hoạt động con.
16. Báo cáo tổng hợp VNU loại trừ `DOANVJU` khỏi bảng xếp hạng CLB thực thi và hỗ trợ lọc `VJU_ANNUAL` / `VNU_DIRECTIVE` / học kỳ + xuất CSV UTF-8 BOM.

---

## 3. Hệ quả & Minh chứng kiểm chứng
- **API Contract:** 293 HTTP operations đồng bộ byte-for-byte giữa `docs/api/openapi.yaml`, `docs/api/catalog.yml` và bản runtime trong JAR (`test_contract.py` 16/16 PASS, `ContractDocumentsTest` PASS, `SecurityAndInputBoundsTest` PASS).
- **UI/UX:** Module `frontend/src/components/directive/*` đều < 400 dòng/file, tuân thủ hệ màu 60/30/10, lưới 4px `rem`, từ ngữ tiếng Việt chuẩn không pha tiếng Anh, hỗ trợ EN/JA fallback (`184/184` unit tests PASS, `tsc` 0 lỗi, `next build` exit 0).
- **Live E2E:** 3/3 kịch bản `US-11..US-13` PASS kèm 23 ảnh `.png` & 8 video `.webm` trên 4 viewport (`1440×900`, `768×1024`, `390×844`, `320×667`), `overflowPx = 0`, `consoleErrors = 0`.
