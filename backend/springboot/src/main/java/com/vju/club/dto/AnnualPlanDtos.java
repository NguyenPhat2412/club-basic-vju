package com.vju.club.dto;

import com.vju.club.dto.response.EventResponse;
import com.vju.club.enums.CampusZone;
import com.vju.club.enums.EventActivityTier;
import com.vju.club.enums.EventPlanCategory;
import com.vju.club.enums.EventScale;
import com.vju.club.enums.EventStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class AnnualPlanDtos {
    private AnnualPlanDtos() {}

    public record AnnualPlanUnitSummary(
            UUID clubId,
            String clubCode,
            String clubName,
            long totalActivities,
            long generalCount,
            long recurringInternalCount,
            long completedCount,
            long approvedOrActiveCount,
            long totalRequestedBudgetVnd
    ) {}

    public record AnnualPlanResponse(
            String academicYear,
            long totalActivities,
            long generalCount,
            long recurringInternalCount,
            long totalRequestedBudgetVnd,
            Map<String, Long> byStatus,
            Map<String, Long> byScale,
            List<AnnualPlanUnitSummary> byUnit,
            List<EventResponse> items,
            long total,
            int offset,
            int limit
    ) {}

    public record ImportAnnualPlanItem(
            @NotBlank @Size(max = 64) String clubCode,
            @NotBlank @Size(max = 200) String title,
            @Size(max = 4000) String description,
            EventPlanCategory planCategory,
            EventActivityTier activityTier,
            EventScale eventScale,
            CampusZone campusZone,
            @Size(max = 300) String location,
            OffsetDateTime startTime,
            OffsetDateTime endTime,
            OffsetDateTime registrationDeadline,
            @Size(max = 160) String tentativeTimeLabel,
            @Size(max = 80) String durationLabel,
            @Min(0) @Max(10_000_000_000L) Long requestedBudgetVnd,
            @Size(max = 10) List<String> coHostClubCodes,
            @Size(max = 300) String externalCoHosts,
            @Size(max = 500) String planDocumentUrl,
            @Size(max = 500) String budgetDocumentUrl,
            @Size(max = 500) String postReportUrl,
            @Size(max = 1000) String planNotes,
            EventStatus status
    ) {}

    public record ImportAnnualPlanRequest(
            @NotBlank @Size(max = 16) String academicYear,
            boolean dryRun,
            @NotEmpty @Size(max = 500) List<@Valid ImportAnnualPlanItem> items
    ) {}

    public record ImportAnnualPlanRowResult(
            int rowIndex,
            String clubCode,
            String title,
            String action,
            String message,
            UUID eventId
    ) {}

    public record ImportAnnualPlanResponse(
            String academicYear,
            boolean dryRun,
            int totalRows,
            int createdCount,
            int skippedDuplicateCount,
            int failedCount,
            long totalRequestedBudgetVnd,
            List<ImportAnnualPlanRowResult> results
    ) {}
}
