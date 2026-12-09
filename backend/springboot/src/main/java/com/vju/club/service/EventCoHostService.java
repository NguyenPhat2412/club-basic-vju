package com.vju.club.service;

import com.vju.club.dto.CoHostAndCampaignDtos.EventCoHostDetailResponse;
import com.vju.club.dto.CoHostAndCampaignDtos.InviteCoHostsRequest;
import com.vju.club.dto.CoHostAndCampaignDtos.RespondCoHostRequest;
import com.vju.club.security.Actor;

import java.util.List;
import java.util.UUID;

public interface EventCoHostService {
    List<EventCoHostDetailResponse> listForEvent(Actor actor, UUID eventId);

    List<EventCoHostDetailResponse> listForClub(Actor actor, UUID clubId);

    List<EventCoHostDetailResponse> inviteCoHosts(Actor actor, UUID clubId, UUID eventId, InviteCoHostsRequest request);

    EventCoHostDetailResponse respond(Actor actor, UUID eventId, UUID coHostClubId, RespondCoHostRequest request);
}
