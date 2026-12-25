package com.vju.club.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class EventConflictDtos {
    private EventConflictDtos() {
    }

    public record EventConflictItem(
            UUID eventId,
            String title,
            UUID clubId,
            String clubCode,
            String clubName,
            String status,
            OffsetDateTime startTime,
            OffsetDateTime endTime,
            String location,
            String campusZone,
            String conflictLevel,
            String reason
    ) {
    }

    public record EventConflictCheckResponse(
            boolean hasVenueConflict,
            int totalConflicts,
            List<EventConflictItem> conflicts
    ) {
    }
}
