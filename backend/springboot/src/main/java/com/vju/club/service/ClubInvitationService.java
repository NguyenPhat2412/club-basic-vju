package com.vju.club.service;

import com.vju.club.dto.request.CreateClubInvitationsRequest;
import com.vju.club.dto.response.AcceptClubInvitationResponse;
import com.vju.club.dto.response.BatchClubInvitationResponse;
import com.vju.club.dto.response.ClubInvitationResponse;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.dto.response.PublicClubInvitationResponse;
import com.vju.club.security.Actor;

import java.util.UUID;

public interface ClubInvitationService {
    BatchClubInvitationResponse createBatch(Actor actor, UUID clubId, CreateClubInvitationsRequest request);

    PageResponse<ClubInvitationResponse> listForClub(Actor actor, UUID clubId, String status, int offset, int limit);

    ClubInvitationResponse resend(Actor actor, UUID clubId, UUID invitationId);

    void revoke(Actor actor, UUID clubId, UUID invitationId);

    PublicClubInvitationResponse getPublicByToken(String token);

    AcceptClubInvitationResponse acceptByToken(Actor actor, String token);
}
