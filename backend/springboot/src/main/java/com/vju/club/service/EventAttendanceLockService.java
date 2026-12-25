package com.vju.club.service;

import com.vju.club.dto.request.LockEventAttendanceRequest;
import com.vju.club.dto.response.EventResponse;
import com.vju.club.security.Actor;

import java.util.UUID;

public interface EventAttendanceLockService {
    EventResponse lockAttendance(Actor actor, UUID eventId, LockEventAttendanceRequest request);
}
