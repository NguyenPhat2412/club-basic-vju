package com.vju.club.dto.response;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

public record ClubDuesCycleResponse(
        UUID id,
        UUID clubId,
        String title,
        long amount,
        LocalDate dueDate,
        String note,
        String status,
        long totalMembers,
        long paidCount,
        long unpaidCount,
        long totalCollected,
        OffsetDateTime createdAt
) {
}
