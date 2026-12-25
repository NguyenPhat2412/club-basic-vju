package com.vju.club.controller;

import com.vju.club.common.ApiPaths;
import com.vju.club.dto.request.CreateFinanceTransactionRequest;
import com.vju.club.dto.request.UpdateFinanceStatusRequest;
import com.vju.club.dto.response.ClubFinanceSummaryResponse;
import com.vju.club.dto.response.ClubFinanceTransactionResponse;
import com.vju.club.dto.response.FinanceReceiptUploadResponse;
import com.vju.club.enums.FinanceTransactionStatus;
import com.vju.club.enums.FinanceTransactionType;
import com.vju.club.security.Actor;
import com.vju.club.service.ClubFinanceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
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
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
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

    @PostMapping(value = ApiPaths.CLUB_FINANCE_RECEIPTS, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Tải ảnh hoá đơn / chứng từ cho giao dịch quỹ câu lạc bộ (tối đa 5MB)")
    public ResponseEntity<FinanceReceiptUploadResponse> uploadReceipt(
            Actor actor,
            @PathVariable UUID clubId,
            @RequestParam("file") MultipartFile file
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(financeService.uploadReceipt(actor, clubId, file));
    }

    @GetMapping(ApiPaths.CLUB_FINANCE_TX_RECEIPT)
    @Operation(summary = "Xem hoặc tải ảnh hoá đơn / chứng từ của giao dịch quỹ câu lạc bộ")
    public ResponseEntity<Resource> downloadReceipt(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable UUID txId
    ) {
        ClubFinanceService.StoredReceipt receipt = financeService.openReceipt(actor, clubId, txId);
        ContentDisposition disposition = ContentDisposition.inline()
                .filename(receipt.fileName(), StandardCharsets.UTF_8)
                .build();
        ResponseEntity.BodyBuilder builder = ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(receipt.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header(HttpHeaders.CACHE_CONTROL, "private, max-age=3600")
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'");
        if (receipt.stored().size() > 0) {
            builder.contentLength(receipt.stored().size());
        }
        return builder.body(new InputStreamResource(receipt.stored().content()));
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
