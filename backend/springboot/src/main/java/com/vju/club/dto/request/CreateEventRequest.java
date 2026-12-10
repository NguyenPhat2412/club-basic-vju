package com.vju.club.dto.request;

import com.vju.club.enums.CampusZone;
import com.vju.club.enums.EventActivityTier;
import com.vju.club.enums.EventPlanCategory;
import com.vju.club.enums.EventScale;
import com.vju.club.enums.EventSourceType;
import com.vju.club.enums.EventStatus;
import com.vju.club.enums.EventType;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record CreateEventRequest(
        UUID departmentId,
        @NotBlank @Size(max = 200) String title,
        @Size(max = 4000) String description,
        @Size(max = 64) String eventType,
        @Size(max = 300) String location,
        OffsetDateTime startTime,
        OffsetDateTime endTime,
        OffsetDateTime registrationDeadline,
        Boolean allowCtv,
        Boolean allowPublicAttendees,
        Boolean requiresSubmission,
        @Min(1) @Max(100_000) Integer maxParticipants,
        EventStatus status,
        @Size(max = 16) String academicTerm,
        @Size(max = 500) String coverImageUrl,
        UUID parentEventId,
        @Size(max = 32) String boothCode,
        @Size(max = 500) String venueMapUrl,
        @Size(max = 500) String facebookPostUrl,
        @Size(max = 500) String recapAlbumUrl,
        Boolean allowShuttleBus,
        @Size(max = 20) List<UUID> coHostClubIds,
        @DecimalMin("0.0") @DecimalMax("100.0") BigDecimal trainingPoints,
        EventSourceType sourceType,
        UUID directiveId,
        @Size(max = 16) String academicYear,
        EventPlanCategory planCategory,
        EventActivityTier activityTier,
        EventScale eventScale,
        CampusZone campusZone,
        @Size(max = 160) String tentativeTimeLabel,
        @Size(max = 80) String durationLabel,
        @Min(0) @Max(10_000_000_000L) Long requestedBudgetVnd,
        @Size(max = 300) String externalCoHosts,
        @Size(max = 500) String planDocumentUrl,
        @Size(max = 500) String budgetDocumentUrl,
        @Size(max = 500) String postReportUrl,
        @Size(max = 1000) String planNotes
) {
    public CreateEventRequest(UUID departmentId, String title, String description, String eventType,
                              String location, OffsetDateTime startTime, OffsetDateTime endTime,
                              OffsetDateTime registrationDeadline, Boolean allowCtv, Boolean allowPublicAttendees,
                              Boolean requiresSubmission, Integer maxParticipants, EventStatus status,
                              String academicTerm, String coverImageUrl, UUID parentEventId, String boothCode,
                              String venueMapUrl, String facebookPostUrl, String recapAlbumUrl,
                              Boolean allowShuttleBus, List<UUID> coHostClubIds, BigDecimal trainingPoints,
                              EventSourceType sourceType, UUID directiveId) {
        this(departmentId, title, description, eventType, location, startTime, endTime, registrationDeadline,
                allowCtv, allowPublicAttendees, requiresSubmission, maxParticipants, status, academicTerm,
                coverImageUrl, parentEventId, boothCode, venueMapUrl, facebookPostUrl, recapAlbumUrl,
                allowShuttleBus, coHostClubIds, trainingPoints, sourceType, directiveId,
                null, null, null, null, null, null, null, null, null, null, null, null, null);
    }

    public CreateEventRequest(UUID departmentId, String title, String description, String eventType,
                              String location, OffsetDateTime startTime, OffsetDateTime endTime,
                              OffsetDateTime registrationDeadline, Boolean allowCtv, Boolean allowPublicAttendees,
                              Boolean requiresSubmission, Integer maxParticipants, EventStatus status,
                              String academicTerm, String coverImageUrl, UUID parentEventId, String boothCode,
                              String venueMapUrl, String facebookPostUrl, String recapAlbumUrl,
                              Boolean allowShuttleBus, List<UUID> coHostClubIds, BigDecimal trainingPoints) {
        this(departmentId, title, description, eventType, location, startTime, endTime, registrationDeadline,
                allowCtv, allowPublicAttendees, requiresSubmission, maxParticipants, status, academicTerm,
                coverImageUrl, parentEventId, boothCode, venueMapUrl, facebookPostUrl, recapAlbumUrl,
                allowShuttleBus, coHostClubIds, trainingPoints, null, null);
    }

    public CreateEventRequest(UUID departmentId, String title, String description, EventType eventType,
                              String location, OffsetDateTime startTime, OffsetDateTime endTime,
                              OffsetDateTime registrationDeadline, Boolean allowCtv,
                              Boolean requiresSubmission, Integer maxParticipants, EventStatus status) {
        this(departmentId, title, description, eventType == null ? null : eventType.name(), location, startTime, endTime,
                registrationDeadline, allowCtv, null, requiresSubmission, maxParticipants, status, null, null,
                null, null, null, null, null, null, null, null);
    }

    public CreateEventRequest(UUID departmentId, String title, String description, EventType eventType,
                              String location, OffsetDateTime startTime, OffsetDateTime endTime,
                              OffsetDateTime registrationDeadline, Boolean allowCtv,
                              Boolean requiresSubmission, Integer maxParticipants, EventStatus status,
                              String academicTerm) {
        this(departmentId, title, description, eventType == null ? null : eventType.name(), location, startTime, endTime,
                registrationDeadline, allowCtv, null, requiresSubmission, maxParticipants, status, academicTerm, null,
                null, null, null, null, null, null, null, null);
    }

    public CreateEventRequest(UUID departmentId, String title, String description, EventType eventType,
                              String location, OffsetDateTime startTime, OffsetDateTime endTime,
                              OffsetDateTime registrationDeadline, Boolean allowCtv, Boolean allowPublicAttendees,
                              Boolean requiresSubmission, Integer maxParticipants, EventStatus status,
                              String academicTerm, String coverImageUrl) {
        this(departmentId, title, description, eventType == null ? null : eventType.name(), location, startTime, endTime,
                registrationDeadline, allowCtv, allowPublicAttendees, requiresSubmission, maxParticipants, status,
                academicTerm, coverImageUrl, null, null, null, null, null, null, null, null);
    }
}
