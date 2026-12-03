package com.vju.club.service;

import com.vju.club.dto.response.EventsTimelineResponse;
import com.vju.club.security.Actor;

import java.time.OffsetDateTime;
import java.util.UUID;

public interface EventsTimelineService {
    EventsTimelineResponse getTimeline(
            Actor actor,
            UUID clubId,
            String academicTerm,
            OffsetDateTime from,
            OffsetDateTime to
    );
}
