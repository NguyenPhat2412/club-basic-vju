package com.vju.club.dto.response;

import java.util.List;

public record BatchClubInvitationResponse(
        List<ClubInvitationResponse> created,
        List<SkippedClubInvitationResponse> skipped,
        int emailsQueued
) {
    public record SkippedClubInvitationResponse(
            String input,
            String reason
    ) { }
}
