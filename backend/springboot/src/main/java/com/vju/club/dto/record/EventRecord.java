package com.vju.club.dto.record;

import com.vju.club.enums.EventStatus;

import java.time.OffsetDateTime;
import java.util.UUID;

public record EventRecord(
        UUID id,
        UUID clubId,
        UUID departmentId,
        String title,
        String description,
        String eventType,
        String location,
        OffsetDateTime startTime,
        OffsetDateTime endTime,
        OffsetDateTime registrationDeadline,
        boolean allowCtv,
        boolean allowPublicAttendees,
        boolean requiresSubmission,
        Integer maxParticipants,
        EventStatus status,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {
}
