package com.vju.club.dto;

import com.vju.club.enums.CoHostStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class CoHostAndCampaignDtos {
    private CoHostAndCampaignDtos() {}

    public record CoHostInviteItem(
            @NotNull UUID clubId,
            @Size(max = 250) String roleNote
    ) {}

    public record InviteCoHostsRequest(
            @NotEmpty @Size(max = 20) List<@Valid CoHostInviteItem> invitations
    ) {}

    public record RespondCoHostRequest(
            @NotNull CoHostStatus status,
            @Size(max = 500) String responseNote
    ) {}

    public record EventCoHostDetailResponse(
            UUID eventId,
            String eventTitle,
            UUID hostClubId,
            String hostClubCode,
            String hostClubName,
            UUID clubId,
            String clubCode,
            String clubName,
            CoHostStatus status,
            String roleNote,
            String responseNote,
            UUID invitedBy,
            UUID respondedBy,
            OffsetDateTime respondedAt,
            OffsetDateTime createdAt
    ) {}

    public record CampaignClubContributionRow(
            UUID clubId,
            String clubCode,
            String clubName,
            long eventCount,
            long registrationCount,
            long presentCount,
            long approvedFundraisingVnd,
            long pendingFundraisingVnd
    ) {}

    public record CampaignChildEventRow(
            UUID eventId,
            UUID clubId,
            String clubCode,
            String clubName,
            String title,
            String status,
            String sourceType,
            List<String> acceptedCoHostCodes,
            long registrationCount,
            long presentCount,
            long approvedFundraisingVnd
    ) {}

    public record CampaignRollupResponse(
            UUID parentEventId,
            String parentEventTitle,
            String parentClubCode,
            String academicTerm,
            long childEventCount,
            long totalDirectives,
            long totalRegistrations,
            long totalPresentVisits,
            long uniqueParticipants,
            long totalCertificatesIssued,
            long totalApprovedFundraisingVnd,
            long totalPendingFundraisingVnd,
            List<CampaignClubContributionRow> clubContributions,
            List<CampaignChildEventRow> childEvents
    ) {}
}
