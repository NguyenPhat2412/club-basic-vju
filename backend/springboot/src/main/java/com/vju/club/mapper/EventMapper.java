package com.vju.club.mapper;

import com.vju.club.dto.record.EventRecord;
import com.vju.club.dto.response.EventAttendanceResponse;
import com.vju.club.dto.response.EventCoHostResponse;
import com.vju.club.dto.response.EventFeedbackResponse;
import com.vju.club.dto.response.EventRegistrationResponse;
import com.vju.club.dto.response.EventResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.Event;
import com.vju.club.entity.EventAttendance;
import com.vju.club.entity.EventFeedback;
import com.vju.club.entity.EventRegistration;
import com.vju.club.enums.EventStatus;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Set;

@Mapper
public interface EventMapper {
    @Mapping(target = "clubId", source = "club.id")
    @Mapping(target = "clubCode", source = "club.code")
    @Mapping(target = "clubName", source = "club.name")
    @Mapping(target = "departmentId", source = "department.id")
    @Mapping(target = "departmentName", source = "department.name")
    @Mapping(target = "parentEventId", source = "parentEvent.id")
    @Mapping(target = "parentEventTitle", source = "parentEvent.title")
    @Mapping(target = "status", expression = "java(resolveEffectiveStatus(event))")
    @Mapping(target = "eventTypeLabel", expression = "java(resolveEventTypeLabel(event))")
    @Mapping(target = "childBoothCount", constant = "0")
    @Mapping(target = "coHosts", expression = "java(mapCoHosts(event.getCoHosts()))")
    @Mapping(target = "sourceType", expression = "java(event.getSourceType() == null ? \"CLUB_INITIATIVE\" : event.getSourceType().name())")
    @Mapping(target = "directiveId", source = "directive.id")
    @Mapping(target = "planCategory", expression = "java(event.getPlanCategory() == null ? \"GENERAL\" : event.getPlanCategory().name())")
    @Mapping(target = "activityTier", expression = "java(event.getActivityTier() == null ? null : event.getActivityTier().name())")
    @Mapping(target = "eventScale", expression = "java(event.getEventScale() == null ? \"CAMPUS\" : event.getEventScale().name())")
    @Mapping(target = "campusZone", expression = "java(event.getCampusZone() == null ? null : event.getCampusZone().name())")
    EventResponse toResponse(Event event);

    default String resolveEffectiveStatus(Event event) {
        if (event == null || event.getStatus() == null) {
            return null;
        }
        if (event.getStatus() == EventStatus.OPEN_REGISTRATION) {
            OffsetDateTime now = OffsetDateTime.now();
            if (event.getEndTime() != null && !event.getEndTime().isAfter(now)) {
                return EventStatus.COMPLETED.name();
            }
            if (event.getRegistrationDeadline() != null && !event.getRegistrationDeadline().isAfter(now)) {
                return EventStatus.CLOSED_REGISTRATION.name();
            }
        }
        return event.getStatus().name();
    }

    default String resolveEventTypeLabel(Event event) {
        if (event == null) {
            return null;
        }
        if (event.getActivityType() != null && event.getActivityType().getName() != null
                && !event.getActivityType().getName().isBlank()) {
            return event.getActivityType().getName();
        }
        String code = event.getEventType();
        if (code == null) {
            return null;
        }
        return switch (code) {
            case "CLUB_EVENT" -> "Sự kiện câu lạc bộ";
            case "MEETING" -> "Lịch sinh hoạt nội bộ CLB";
            case "WORKSHOP" -> "Workshop / Hội thảo";
            case "RECRUITMENT" -> "Phỏng vấn / Tuyển CTV sự kiện";
            default -> code;
        };
    }

    default List<EventCoHostResponse> mapCoHosts(Set<Club> clubs) {
        if (clubs == null || clubs.isEmpty()) {
            return List.of();
        }
        return clubs.stream()
                .sorted(Comparator.comparing(Club::getName, String.CASE_INSENSITIVE_ORDER))
                .map(c -> new EventCoHostResponse(c.getId(), c.getCode(), c.getName()))
                .toList();
    }

    @Mapping(target = "clubId", source = "club.id")
    @Mapping(target = "departmentId", source = "department.id")
    EventRecord toRecord(Event event);

    @Mapping(target = "eventId", source = "event.id")
    @Mapping(target = "userId", source = "user.id")
    @Mapping(target = "userEmail", source = "user.email")
    @Mapping(target = "userFullName", source = "user.fullName")
    @Mapping(target = "studentCode", source = "user.studentCode")
    @Mapping(target = "userAvatarUrl", source = "user.avatarUrl")
    EventRegistrationResponse toRegistrationResponse(EventRegistration registration);

    @Mapping(target = "eventId", source = "event.id")
    @Mapping(target = "userId", source = "user.id")
    @Mapping(target = "userEmail", source = "user.email")
    @Mapping(target = "userFullName", source = "user.fullName")
    @Mapping(target = "studentCode", source = "user.studentCode")
    @Mapping(target = "checkedBy", source = "checkedBy.id")
    EventAttendanceResponse toAttendanceResponse(EventAttendance attendance);

    @Mapping(target = "eventId", source = "event.id")
    @Mapping(target = "userId", source = "user.id")
    @Mapping(target = "userFullName", source = "user.fullName")
    EventFeedbackResponse toFeedbackResponse(EventFeedback feedback);
}
