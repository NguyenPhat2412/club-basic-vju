package com.vju.club.controller;

import com.vju.club.annotation.PublicEndpoint;
import com.vju.club.common.ApiPaths;
import com.vju.club.dto.request.CreateClubInvitationsRequest;
import com.vju.club.dto.response.AcceptClubInvitationResponse;
import com.vju.club.dto.response.BatchClubInvitationResponse;
import com.vju.club.dto.response.ClubInvitationResponse;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.dto.response.PublicClubInvitationResponse;
import com.vju.club.security.Actor;
import com.vju.club.service.ClubInvitationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping(ApiPaths.API_V1)
@RequiredArgsConstructor
public class ClubInvitationController {
    private final ClubInvitationService invitationService;

    @PostMapping(ApiPaths.CLUB_INVITATIONS)
    public ResponseEntity<BatchClubInvitationResponse> createBatch(
            Actor actor,
            @PathVariable UUID clubId,
            @Valid @RequestBody CreateClubInvitationsRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(invitationService.createBatch(actor, clubId, request));
    }

    @GetMapping(ApiPaths.CLUB_INVITATIONS)
    public PageResponse<ClubInvitationResponse> listForClub(
            Actor actor,
            @PathVariable UUID clubId,
            @RequestParam(required = false) @jakarta.validation.constraints.Size(max = 24) String status,
            @RequestParam(defaultValue = "0") @Min(0) int offset,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int limit) {
        return invitationService.listForClub(actor, clubId, status, offset, limit);
    }

    @PostMapping(ApiPaths.CLUB_INVITATION_RESEND)
    public ClubInvitationResponse resend(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable UUID invitationId) {
        return invitationService.resend(actor, clubId, invitationId);
    }

    @DeleteMapping(ApiPaths.CLUB_INVITATION_BY_ID)
    public ResponseEntity<Void> revoke(
            Actor actor,
            @PathVariable UUID clubId,
            @PathVariable UUID invitationId) {
        invitationService.revoke(actor, clubId, invitationId);
        return ResponseEntity.noContent().build();
    }

    @PublicEndpoint
    @GetMapping(ApiPaths.PUBLIC_INVITATION_BY_TOKEN)
    public PublicClubInvitationResponse getPublicByToken(@PathVariable @jakarta.validation.constraints.Size(max = 128) String token) {
        return invitationService.getPublicByToken(token);
    }

    @PostMapping(ApiPaths.ACCEPT_INVITATION_BY_TOKEN)
    public AcceptClubInvitationResponse acceptByToken(Actor actor, @PathVariable @jakarta.validation.constraints.Size(max = 128) String token) {
        return invitationService.acceptByToken(actor, token);
    }
}
