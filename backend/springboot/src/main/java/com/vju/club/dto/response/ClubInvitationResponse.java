package com.vju.club.dto.response;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ClubInvitationResponse(
        UUID id,
        UUID clubId,
        String clubCode,
        String clubName,
        String email,
        String inviteeName,
        String inviteType,
        UUID departmentId,
        String departmentName,
        String status,
        String note,
        UUID invitedById,
        String invitedByName,
        OffsetDateTime expiresAt,
        OffsetDateTime acceptedAt,
        UUID acceptedUserId,
        OffsetDateTime lastSentAt,
        OffsetDateTime createdAt,
        String inviteUrl
) { }
