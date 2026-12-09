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
        boolean isCampaignContribution
) {}
