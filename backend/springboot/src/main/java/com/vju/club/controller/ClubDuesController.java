package com.vju.club.controller;

import com.vju.club.common.ApiPaths;
import com.vju.club.dto.request.CreateDuesCycleRequest;
import com.vju.club.dto.response.ClubDuesCycleResponse;
import com.vju.club.dto.response.ClubDuesPaymentResponse;
import com.vju.club.dto.response.DuesRemindResponse;
import com.vju.club.security.Actor;
import com.vju.club.service.ClubDuesService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping(ApiPaths.API_V1)
@RequiredArgsConstructor
@Tag(name = "Club Dues", description = "Quản lý đợt thu quỹ thành viên định kỳ và đồng bộ sổ thu chi CLB")
public class ClubDuesController {
    private final ClubDuesService duesService;

    @GetMapping(ApiPaths.CLUB_DUES_CYCLES)
    @Operation(summary = "Danh sách các đợt thu quỹ của câu lạc bộ")
    public List<ClubDuesCycleResponse> listCycles(
            Actor actor,
            @PathVariable UUID clubId
    ) {
        return duesService.listCycles(actor, clubId);
    }

    @PostMapping(ApiPaths.CLUB_DUES_CYCLES)
    @Operation(summary = "Tạo đợt thu quỹ mới cho toàn bộ thành viên đang hoạt động của CLB")
    public ResponseEntity<ClubDuesCycleResponse> createCycle(
            Actor actor,
            @PathVariable UUID clubId,
            @Valid @RequestBody CreateDuesCycleRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(duesService.createCycle(actor, clubId, request));
    }

    @GetMapping(ApiPaths.CLUB_DUES_CYCLE_PAYMENTS)
    @Operation(summary = "Danh sách trạng thái đóng quỹ của từng thành viên trong đợt")
    public List<ClubDuesPaymentResponse> listPayments(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable UUID cycleId
    ) {
        return duesService.listPayments(actor, clubId, cycleId);
    }

    @PostMapping(ApiPaths.CLUB_DUES_PAYMENT_MARK_PAID)
    @Operation(summary = "Xác nhận thành viên đã đóng quỹ và tự động ghi nhận khoản thu vào sổ quỹ CLB")
    public ClubDuesPaymentResponse markPaid(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable UUID cycleId,
            @PathVariable UUID paymentId
    ) {
        return duesService.markPaid(actor, clubId, cycleId, paymentId);
    }

    @PostMapping(ApiPaths.CLUB_DUES_CYCLE_REMIND)
    @Operation(summary = "Gửi thông báo nhắc đóng quỹ tới các thành viên chưa đóng trong đợt")
    public DuesRemindResponse remindUnpaid(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable UUID cycleId
    ) {
        return duesService.remindUnpaid(actor, clubId, cycleId);
    }
}
