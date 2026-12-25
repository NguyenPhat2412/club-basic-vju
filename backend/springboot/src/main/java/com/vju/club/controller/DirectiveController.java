package com.vju.club.controller;

import com.vju.club.common.ApiPaths;
import com.vju.club.dto.DirectiveDtos.*;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.enums.DirectiveStatus;
import com.vju.club.enums.EventSourceType;
import com.vju.club.security.Actor;
import com.vju.club.service.DirectiveService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping(ApiPaths.API_V1)
@RequiredArgsConstructor
@Validated
@Tag(name = "Youth Union Directives", description = "Kế hoạch chỉ đạo từ Đoàn Thanh niên đẩy về CLB (nguồn VJU / VNU)")
public class DirectiveController {

    private final DirectiveService directiveService;

    @PostMapping(ApiPaths.DIRECTIVES)
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Tạo mới kế hoạch chỉ đạo Đoàn Thanh niên (Nháp hoặc Ban hành ngay)")
    public DirectiveResponse create(Actor actor, @Valid @RequestBody CreateDirectiveRequest request) {
        return directiveService.create(actor, request);
    }

    @GetMapping(ApiPaths.DIRECTIVES)
    @Operation(summary = "Danh sách kế hoạch chỉ đạo theo phạm vi (Đoàn thấy tất cả, CLB thấy kế hoạch được giao)")
    public PageResponse<DirectiveResponse> list(
            Actor actor,
            @RequestParam(required = false) EventSourceType sourceType,
            @RequestParam(required = false) DirectiveStatus status,
            @RequestParam(required = false) @Size(max = 16) String academicTerm,
            @RequestParam(required = false) UUID clubId,
            @RequestParam(required = false) UUID ownerDepartmentId,
            @RequestParam(defaultValue = "0") @Min(0) int offset,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int limit
    ) {
        return directiveService.list(actor, sourceType, status, academicTerm, clubId, ownerDepartmentId, offset, limit);
    }

    @GetMapping(ApiPaths.DIRECTIVE_BY_ID)
    @Operation(summary = "Chi tiết kế hoạch chỉ đạo và tiến độ từng CLB được phân công")
    public DirectiveResponse get(Actor actor, @PathVariable UUID directiveId) {
        return directiveService.get(actor, directiveId);
    }

    @PutMapping(ApiPaths.DIRECTIVE_BY_ID)
    @Operation(summary = "Cập nhật kế hoạch chỉ đạo, thêm/rút CLB hoặc chuyển Ủy viên BCH phụ trách")
    public DirectiveResponse update(
            Actor actor,
            @PathVariable UUID directiveId,
            @Valid @RequestBody UpdateDirectiveRequest request
    ) {
        return directiveService.update(actor, directiveId, request);
    }

    @PostMapping(ApiPaths.DIRECTIVE_ISSUE)
    @Operation(summary = "Ban hành kế hoạch chỉ đạo (DRAFT -> ISSUED) và thông báo tới các CLB")
    public DirectiveResponse issue(Actor actor, @PathVariable UUID directiveId) {
        return directiveService.issue(actor, directiveId);
    }

    @PostMapping(ApiPaths.DIRECTIVE_CANCEL)
    @Operation(summary = "Hủy kế hoạch chỉ đạo và thu hồi phân công chưa nghiệm thu")
    public DirectiveResponse cancel(
            Actor actor,
            @PathVariable UUID directiveId,
            @Valid @RequestBody(required = false) CancelDirectiveRequest request
    ) {
        return directiveService.cancel(actor, directiveId, request);
    }

    @PostMapping(ApiPaths.DIRECTIVE_REMIND)
    @Operation(summary = "Gửi thông báo nhắc hạn tới các CLB chưa hoàn thành kế hoạch")
    public DirectiveResponse remind(Actor actor, @PathVariable UUID directiveId) {
        return directiveService.remind(actor, directiveId);
    }

    @PostMapping(ApiPaths.DIRECTIVE_ASSIGNMENT_RESPOND)
    @Operation(summary = "CLB tiếp nhận, từ chối (có lý do) hoặc gắn sự kiện triển khai vào kế hoạch")
    public DirectiveResponse respondAssignment(
            Actor actor,
            @PathVariable UUID directiveId,
            @PathVariable UUID clubId,
            @Valid @RequestBody RespondDirectiveRequest request
    ) {
        return directiveService.respondAssignment(actor, directiveId, clubId, request);
    }

    @PostMapping(ApiPaths.DIRECTIVE_ASSIGNMENT_SUBMIT)
    @Operation(summary = "CLB nộp báo cáo kết quả và đường dẫn minh chứng hoàn thành kế hoạch")
    public DirectiveResponse submitReport(
            Actor actor,
            @PathVariable UUID directiveId,
            @PathVariable UUID clubId,
            @Valid @RequestBody SubmitDirectiveReportRequest request
    ) {
        return directiveService.submitReport(actor, directiveId, clubId, request);
    }

    @PostMapping(ApiPaths.DIRECTIVE_ASSIGNMENT_EVALUATE)
    @Operation(summary = "BCH Đoàn nghiệm thu xếp loại hoặc yêu cầu CLB bổ sung báo cáo")
    public DirectiveResponse evaluateAssignment(
            Actor actor,
            @PathVariable UUID directiveId,
            @PathVariable UUID clubId,
            @Valid @RequestBody EvaluateDirectiveRequest request
    ) {
        return directiveService.evaluateAssignment(actor, directiveId, clubId, request);
    }

    @GetMapping(ApiPaths.REPORTS_DIRECTIVES_SUMMARY)
    @Operation(summary = "Báo cáo tổng hợp kế hoạch theo nguồn (VNU / VJU) và bảng xếp loại 12 CLB")
    public DirectiveSummaryReportResponse summaryReport(
            Actor actor,
            @RequestParam(required = false) EventSourceType sourceType,
            @RequestParam(required = false) @Size(max = 16) String academicTerm
    ) {
        return directiveService.getSummaryReport(actor, sourceType, academicTerm);
    }
}
