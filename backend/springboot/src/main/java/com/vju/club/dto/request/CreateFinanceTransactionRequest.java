package com.vju.club.dto.request;

import com.vju.club.enums.FinanceTransactionStatus;
import com.vju.club.enums.FinanceTransactionType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;
import java.util.UUID;

public record CreateFinanceTransactionRequest(
        @NotNull(message = "Loại giao dịch không được để trống")
        FinanceTransactionType txType,

        @NotBlank(message = "Danh mục không được để trống")
        @Size(max = 64, message = "Danh mục tối đa 64 ký tự")
        String category,

        @NotBlank(message = "Tiêu đề giao dịch không được để trống")
        @Size(max = 200, message = "Tiêu đề tối đa 200 ký tự")
        String title,

        @NotNull(message = "Số tiền không được để trống")
        @Min(value = 1, message = "Số tiền phải lớn hơn 0")
        @Max(value = 10_000_000_000L, message = "Số tiền tối đa 10 tỷ VNĐ")
        Long amountVnd,

        UUID eventId,

        OffsetDateTime occurredAt,

        FinanceTransactionStatus status,

        @Size(max = 1000, message = "Ghi chú tối đa 1000 ký tự")
        String note,

        @Size(max = 500, message = "Đường dẫn chứng từ tối đa 500 ký tự")
        String receiptUrl,

        Boolean isCampaignContribution,

        @Size(max = 512)
        String receiptStorageKey,

        @Size(max = 255)
        String receiptFileName,

        @Size(max = 100)
        String receiptContentType
) {
    public CreateFinanceTransactionRequest(
            FinanceTransactionType txType,
            String category,
            String title,
            Long amountVnd,
            UUID eventId,
            OffsetDateTime occurredAt,
            FinanceTransactionStatus status,
            String note,
            String receiptUrl,
            Boolean isCampaignContribution
    ) {
        this(txType, category, title, amountVnd, eventId, occurredAt, status, note, receiptUrl,
                isCampaignContribution, null, null, null);
    }

    public CreateFinanceTransactionRequest(
            FinanceTransactionType txType,
            String category,
            String title,
            Long amountVnd,
            UUID eventId,
            OffsetDateTime occurredAt,
            FinanceTransactionStatus status,
            String note,
            String receiptUrl
    ) {
        this(txType, category, title, amountVnd, eventId, occurredAt, status, note, receiptUrl,
                Boolean.FALSE, null, null, null);
    }
}
