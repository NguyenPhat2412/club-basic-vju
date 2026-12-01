package com.vju.club.dto.response;

import java.time.OffsetDateTime;
import java.util.UUID;

public record EmailDeliveryLogResponse(
        UUID id,
        UUID clubId,
        String clubName,
        String templateKey,
        UUID recipientUserId,
        String recipientEmail,
        String recipientName,
        String subject,
        String transportSource,
        String status,
        String errorMessage,
        int retryCount,
        boolean canRetry,
        OffsetDateTime sentAt,
        OffsetDateTime createdAt) {
}
