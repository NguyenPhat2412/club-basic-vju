package com.vju.club.dto.response;

import java.time.OffsetDateTime;
import java.util.UUID;

public record PublicClubInvitationResponse(
        UUID id,
        UUID clubId,
        String clubCode,
        String clubName,
        String clubLogoUrl,
        UUID departmentId,
        String departmentName,
        String inviteType,
        String invitedEmail,
        String inviteeName,
        String note,
        String invitedByName,
        String status,
        boolean expired,
        OffsetDateTime expiresAt
) { }
