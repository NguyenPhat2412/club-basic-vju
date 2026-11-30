package com.vju.club.dto.response;

import java.io.Serializable;
import java.time.OffsetDateTime;
import java.util.UUID;

public record ClubActivityTypeResponse(
        UUID id,
        UUID clubId,
        String code,
        String name,
        String description,
        boolean allowMemberWalkInAttendance,
        String status,
        int sortOrder,
        long eventCount,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) implements Serializable {
}
