package com.vju.club.service;

import com.vju.club.dto.CoHostAndCampaignDtos.CampaignRollupResponse;
import com.vju.club.security.Actor;

import java.util.UUID;

public interface CampaignRollupService {
    CampaignRollupResponse getCampaignSummary(Actor actor, UUID parentEventId);
}
