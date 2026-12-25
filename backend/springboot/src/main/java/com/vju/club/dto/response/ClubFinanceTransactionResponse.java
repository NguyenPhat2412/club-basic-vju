package com.vju.club.dto.response;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ClubFinanceTransactionResponse(
        UUID id,
        UUID clubId,
        UUID eventId,
        String eventTitle,
        String txType,
        String category,
        String title,
        long amountVnd,
        OffsetDateTime occurredAt,
        String status,
        String note,
        String receiptUrl,
        UUID recordedBy,
        String recordedByName,
        UUID approvedBy,
        String approvedByName,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        boolean isCampaignContribution,
        boolean hasReceiptFile,
        String receiptFileName,
        String receiptFileUrl
) {
    public ClubFinanceTransactionResponse(
            UUID id,
            UUID clubId,
            UUID eventId,
            String eventTitle,
            String txType,
            String category,
            String title,
            long amountVnd,
            OffsetDateTime occurredAt,
            String status,
            String note,
            String receiptUrl,
            UUID recordedBy,
            String recordedByName,
            UUID approvedBy,
            String approvedByName,
            OffsetDateTime createdAt,
            OffsetDateTime updatedAt,
            boolean isCampaignContribution
    ) {
        this(id, clubId, eventId, eventTitle, txType, category, title, amountVnd, occurredAt, status,
                note, receiptUrl, recordedBy, recordedByName, approvedBy, approvedByName, createdAt,
                updatedAt, isCampaignContribution, false, null, null);
    }
}
