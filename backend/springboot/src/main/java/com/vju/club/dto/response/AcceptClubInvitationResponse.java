package com.vju.club.dto.response;

import java.util.UUID;

public record AcceptClubInvitationResponse(
        UUID invitationId,
        UUID clubId,
        String clubCode,
        String clubName,
        String inviteType,
        UUID membershipId,
        UUID departmentId,
        String redirectPath
) { }
