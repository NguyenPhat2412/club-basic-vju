package com.vju.club.controller;

import com.vju.club.common.ApiPaths;
import com.vju.club.dto.request.CreateFinanceTransactionRequest;
import com.vju.club.dto.request.UpdateFinanceStatusRequest;
import com.vju.club.dto.response.ClubFinanceSummaryResponse;
import com.vju.club.dto.response.ClubFinanceTransactionResponse;
import com.vju.club.enums.FinanceTransactionStatus;
import com.vju.club.enums.FinanceTransactionType;
import com.vju.club.security.Actor;
import com.vju.club.service.ClubFinanceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping(ApiPaths.API_V1)
@RequiredArgsConstructor
@Tag(name = "Club Finance", description = "Sổ quỹ thu chi và tổng hợp tài chính câu lạc bộ")
public class ClubFinanceController {
    private final ClubFinanceService financeService;

    @GetMapping(ApiPaths.CLUB_FINANCE)
    @Operation(summary = "Xem sổ quỹ thu chi và tổng hợp số dư câu lạc bộ")
    public ClubFinanceSummaryResponse list(
            Actor actor,
            @PathVariable UUID clubId,
            @RequestParam(required = false) FinanceTransactionType txType,
            @RequestParam(required = false) FinanceTransactionStatus status,
            @RequestParam(required = false) UUID eventId,
            @RequestParam(required = false) @Size(max = 200) String search
    ) {
        return financeService.list(actor, clubId, txType, status, eventId, search);
    }

    @PostMapping(ApiPaths.CLUB_FINANCE)
    @Operation(summary = "Ghi nhận giao dịch thu hoặc chi mới cho câu lạc bộ")
    public ResponseEntity<ClubFinanceTransactionResponse> create(
            Actor actor,
            @PathVariable UUID clubId,
            @Valid @RequestBody CreateFinanceTransactionRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(financeService.create(actor, clubId, request));
    }

    @PatchMapping(ApiPaths.CLUB_FINANCE_TX_STATUS)
    @Operation(summary = "Phê duyệt hoặc từ chối giao dịch thu chi")
    public ClubFinanceTransactionResponse updateStatus(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable UUID txId,
            @Valid @RequestBody UpdateFinanceStatusRequest request
    ) {
        return financeService.updateStatus(actor, clubId, txId, request);
    }

    @DeleteMapping(ApiPaths.CLUB_FINANCE_TX_BY_ID)
    @Operation(summary = "Xoá giao dịch thu chi")
    public ResponseEntity<Void> delete(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable UUID txId
    ) {
        financeService.delete(actor, clubId, txId);
        return ResponseEntity.noContent().build();
    }
}
