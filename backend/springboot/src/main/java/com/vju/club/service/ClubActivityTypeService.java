package com.vju.club.service;

import com.vju.club.dto.request.ClubActivityTypePatchRequest;
import com.vju.club.dto.request.ClubActivityTypeRequest;
import com.vju.club.dto.response.ClubActivityTypeResponse;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.ClubActivityType;
import com.vju.club.security.Actor;

import java.util.UUID;

public interface ClubActivityTypeService {
    PageResponse<ClubActivityTypeResponse> list(Actor actor, UUID clubId, boolean activeOnly);

    ClubActivityTypeResponse create(Actor actor, UUID clubId, ClubActivityTypeRequest request);

    ClubActivityTypeResponse update(Actor actor, UUID clubId, UUID activityTypeId, ClubActivityTypePatchRequest request);

    void delete(Actor actor, UUID clubId, UUID activityTypeId);

    void ensureDefaultsForClub(Club club);

    ClubActivityType resolveForEvent(Club club, String requestedCode, String existingCode);
}
