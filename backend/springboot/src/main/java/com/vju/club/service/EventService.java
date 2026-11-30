package com.vju.club.service;

import com.vju.club.dto.record.ClubMediaContent;
import com.vju.club.dto.record.UploadedFile;
import com.vju.club.dto.request.CreateEventRequest;
import com.vju.club.dto.request.EventRegistrationRequest;
import com.vju.club.dto.request.RecordAttendanceRequest;
import com.vju.club.dto.request.UpdateEventRegistrationRequest;
import com.vju.club.dto.request.UpdateEventRequest;
import com.vju.club.dto.response.CalendarItemResponse;
import com.vju.club.dto.response.EventAttendanceResponse;
import com.vju.club.dto.response.EventRegistrationResponse;
import com.vju.club.dto.response.EventResponse;
import com.vju.club.dto.response.MyEventParticipationResponse;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.enums.EventParticipantType;
import com.vju.club.enums.EventRegistrationStatus;
import com.vju.club.enums.EventStatus;
import com.vju.club.security.Actor;

import java.io.InputStream;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public interface EventService {
    record EventSubmissionDownload(String fileName, String contentType, long size, InputStream content) {
    }

    PageResponse<EventResponse> listPublic(int offset, int limit);

    List<EventResponse> listPublicBooths(UUID parentEventId);

    PageResponse<EventResponse> listDiscover(Actor actor, int offset, int limit);

    EventResponse create(Actor actor, UUID clubId, CreateEventRequest request);

    EventResponse update(Actor actor, UUID clubId, UUID eventId, UpdateEventRequest request);

    void delete(Actor actor, UUID clubId, UUID eventId);

    EventResponse uploadCover(Actor actor, UUID eventId, UploadedFile file);

    EventResponse deleteCover(Actor actor, UUID eventId);

    ClubMediaContent openCover(String fileName);

    PageResponse<EventResponse> listForClub(Actor actor, UUID clubId, EventStatus status, UUID departmentId, int offset, int limit);

    EventResponse get(Actor actor, UUID eventId);

    EventRegistrationResponse register(Actor actor, UUID eventId, EventRegistrationRequest request);

    EventRegistrationResponse cancelRegistration(Actor actor, UUID eventId);

    EventRegistrationResponse updateRegistration(Actor actor, UUID eventId, UUID registrationId, UpdateEventRegistrationRequest request);

    EventRegistrationResponse uploadMySubmission(Actor actor, UUID eventId, UploadedFile file);

    EventSubmissionDownload downloadSubmission(Actor actor, UUID eventId, UUID registrationId);

    PageResponse<MyEventParticipationResponse> listMyRegistrations(Actor actor, EventRegistrationStatus status,
                                                                   EventParticipantType participantType, int offset, int limit);

    PageResponse<EventRegistrationResponse> listRegistrations(Actor actor, UUID eventId, int offset, int limit);

    List<EventAttendanceResponse> recordAttendance(Actor actor, UUID eventId, RecordAttendanceRequest request);

    List<EventAttendanceResponse> listAttendances(Actor actor, UUID eventId);

    List<CalendarItemResponse> getMyCalendar(Actor actor, OffsetDateTime from, OffsetDateTime to);
}
