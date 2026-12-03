package com.vju.club.service;

import com.vju.club.dto.request.CreateEventFeedbackRequest;
import com.vju.club.dto.response.EventFeedbackResponse;
import com.vju.club.dto.response.EventFeedbackSummaryResponse;
import com.vju.club.security.Actor;

import java.util.UUID;

public interface EventFeedbackService {
    EventFeedbackResponse submitFeedback(Actor actor, UUID eventId, CreateEventFeedbackRequest request);

    EventFeedbackSummaryResponse listFeedbacks(Actor actor, UUID eventId);
}
