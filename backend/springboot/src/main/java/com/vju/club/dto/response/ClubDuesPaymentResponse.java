package com.vju.club.dto.response;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ClubDuesPaymentResponse(
        UUID id,
        UUID cycleId,
        UUID membershipId,
        UUID userId,
        String fullName,
        String email,
        String studentCode,
        long amount,
        String status,
        OffsetDateTime paidAt,
        UUID financeTransactionId,
        OffsetDateTime remindedAt
) {
}
