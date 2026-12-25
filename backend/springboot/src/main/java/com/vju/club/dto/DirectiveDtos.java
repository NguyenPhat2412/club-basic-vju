package com.vju.club.dto;

import com.vju.club.enums.DirectiveAssignmentStatus;
import com.vju.club.enums.DirectiveEvaluationRating;
import com.vju.club.enums.DirectiveStatus;
import com.vju.club.enums.EventSourceType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class DirectiveDtos {
    private DirectiveDtos() {}

    public record CreateDirectiveRequest(
            @NotBlank @Size(max = 200) String title,
            @Size(max = 5000) String description,
            @NotNull EventSourceType sourceType,
            @Size(max = 64) String externalRefNo,
            UUID ownerDepartmentId,
            UUID campaignEventId,
            UUID attachmentDocumentId,
            @Size(max = 16) String academicTerm,
            @NotNull OffsetDateTime dueAt,
            @Size(max = 30) List<UUID> targetClubIds,
            Boolean issueImmediately
    ) {}

    public record UpdateDirectiveRequest(
            @Size(max = 200) String title,
            @Size(max = 5000) String description,
            EventSourceType sourceType,
            @Size(max = 64) String externalRefNo,
            UUID ownerDepartmentId,
            UUID ownerUserId,
            UUID campaignEventId,
            UUID attachmentDocumentId,
            @Size(max = 16) String academicTerm,
            OffsetDateTime dueAt,
            @Size(max = 30) List<UUID> addClubIds,
            @Size(max = 30) List<UUID> withdrawClubIds
    ) {}

    public record RespondDirectiveRequest(
            @NotNull DirectiveAssignmentStatus status,
            @Size(max = 1000) String clubNote,
            UUID linkedEventId
    ) {}

    public record SubmitDirectiveReportRequest(
            @NotBlank @Size(max = 4000) String reportSummary,
            @Size(max = 500) String reportUrl,
            UUID linkedEventId
    ) {}

    public record EvaluateDirectiveRequest(
            @NotNull Boolean approved,
            DirectiveEvaluationRating rating,
            @Min(0) @Max(100) Short score,
            @Size(max = 1000) String evaluationNote
    ) {}

    public record CancelDirectiveRequest(
            @Size(max = 1000) String reason
    ) {}

    public record DirectiveAssignmentResponse(
            UUID id,
            UUID directiveId,
            UUID clubId,
            String clubCode,
            String clubName,
            DirectiveAssignmentStatus status,
            UUID linkedEventId,
            String linkedEventTitle,
            String linkedEventStatus,
            String clubNote,
            String reportSummary,
            String reportUrl,
            DirectiveEvaluationRating evaluationRating,
            Short evaluationScore,
            String evaluationNote,
            UUID respondedBy,
            OffsetDateTime respondedAt,
            OffsetDateTime submittedAt,
            UUID evaluatedBy,
            OffsetDateTime evaluatedAt
    ) {}

    public record DirectiveResponse(
            UUID id,
            String code,
            String title,
            String description,
            EventSourceType sourceType,
            String externalRefNo,
            UUID ownerDepartmentId,
            String ownerDepartmentName,
            UUID ownerUserId,
            String ownerUserName,
            UUID campaignEventId,
            String campaignEventTitle,
            UUID attachmentDocumentId,
            String attachmentDocumentTitle,
            String academicTerm,
            OffsetDateTime dueAt,
            DirectiveStatus status,
            OffsetDateTime reminderSentAt,
            OffsetDateTime createdAt,
            OffsetDateTime updatedAt,
            List<DirectiveAssignmentResponse> assignments
    ) {}

    public record DirectiveClubScoreRow(
            UUID clubId,
            String clubCode,
            String clubName,
            long totalAssigned,
            long evaluatedCount,
            long onTimeCount,
            long overdueOpenCount,
            long coHostCount,
            Double averageScore
    ) {}

    public record DirectiveSummaryReportResponse(
            String sourceType,
            String academicTerm,
            long totalDirectives,
            long vjuAnnualCount,
            long vnuDirectiveCount,
            long totalAssignments,
            long completedAssignments,
            long overdueAssignments,
            List<DirectiveClubScoreRow> clubRankings,
            List<DirectiveResponse> directives
    ) {}
}
