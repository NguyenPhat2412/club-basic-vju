package com.vju.club.service.impl;

import com.vju.club.common.EventConstants;
import com.vju.club.dto.EventConflictDtos.EventConflictCheckResponse;
import com.vju.club.dto.EventConflictDtos.EventConflictItem;
import com.vju.club.entity.Event;
import com.vju.club.enums.CampusZone;
import com.vju.club.enums.EventStatus;
import com.vju.club.error.ApiException;
import com.vju.club.repository.EventRepository;
import com.vju.club.repository.MembershipRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class EventConflictServiceImpl {
    private static final String HIDDEN_TITLE = "Sự kiện nội bộ hoặc chưa công bố";
    private static final Set<EventStatus> PUBLISHED_STATUSES = Set.of(
            EventStatus.OPEN_REGISTRATION, EventStatus.CLOSED_REGISTRATION, EventStatus.COMPLETED);

    private final EventRepository eventRepository;
    private final MembershipRepository membershipRepository;
    private final PermissionAuthorizationService authorizationService;
    private final EventApprovalServiceImpl approvalService;

    @Transactional(readOnly = true)
    public EventConflictCheckResponse checkConflicts(
            Actor actor,
            OffsetDateTime startTime,
            OffsetDateTime endTime,
            String location,
            CampusZone campusZone,
            UUID excludeEventId,
            UUID clubId
    ) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        boolean approver = approvalService.isApprover(actor);
        if (!approver && !authorizationService.hasAnyPermission(actor, EventConstants.PERMISSION_CREATE)
                && !authorizationService.hasAnyPermission(actor, EventConstants.PERMISSION_UPDATE)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied");
        }
        if (startTime == null || endTime == null || !endTime.isAfter(startTime)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TIME_RANGE",
                    "Thời gian kết thúc phải sau thời gian bắt đầu.");
        }

        List<Event> overlapping = eventRepository.findOverlappingActiveEvents(startTime, endTime, excludeEventId);
        String normalizedTargetLocation = normalizeVenue(location);
        Set<UUID> insiderClubIds = approver ? Set.of() : insiderClubIds(actor);

        List<EventConflictItem> venueHits = new ArrayList<>();
        List<EventConflictItem> campusHits = new ArrayList<>();

        for (Event other : overlapping) {
            if (other.getParentEvent() != null && excludeEventId != null
                    && excludeEventId.equals(other.getParentEvent().getId())) {
                continue;
            }
            boolean insider = approver || insiderClubIds.contains(other.getClub().getId());
            if (!insider && other.getStatus() == EventStatus.DRAFT) {
                continue;
            }
            boolean detailVisible = insider || isPublic(other);
            String otherLocationNorm = normalizeVenue(other.getLocation());
            boolean venueMatch = !normalizedTargetLocation.isEmpty()
                    && !otherLocationNorm.isEmpty()
                    && venuesOverlap(normalizedTargetLocation, otherLocationNorm);

            boolean campusMatch = campusZone != null
                    && campusZone != CampusZone.EXTERNAL
                    && campusZone != CampusZone.TBD
                    && other.getCampusZone() == campusZone;

            if (!venueMatch && !campusMatch) {
                continue;
            }

            String level = venueMatch ? "EXACT_VENUE" : "SAME_CAMPUS_TIME";
            String reason = venueMatch
                    ? "Trùng thời gian và địa điểm" + (detailVisible ? " (" + other.getLocation() + ")" : "") + " với " + other.getClub().getName()
                    : "Trùng khung giờ tại cùng cơ sở (" + formatCampusLabel(campusZone) + ") với " + other.getClub().getName();

            EventConflictItem item = new EventConflictItem(
                    other.getId(),
                    detailVisible ? other.getTitle() : HIDDEN_TITLE,
                    other.getClub().getId(),
                    other.getClub().getCode(),
                    other.getClub().getName(),
                    detailVisible ? other.getStatus().name() : null,
                    other.getStartTime(),
                    other.getEndTime(),
                    detailVisible ? other.getLocation() : null,
                    other.getCampusZone() != null ? other.getCampusZone().name() : null,
                    level,
                    reason
            );
            if (venueMatch) {
                venueHits.add(item);
            } else if (clubId == null || !clubId.equals(other.getClub().getId())) {
                campusHits.add(item);
            }
        }

        List<EventConflictItem> combined = new ArrayList<>(venueHits.size() + campusHits.size());
        combined.addAll(venueHits);
        combined.addAll(campusHits);
        return new EventConflictCheckResponse(!venueHits.isEmpty(), combined.size(), combined);
    }

    private Set<UUID> insiderClubIds(Actor actor) {
        Set<UUID> ids = new HashSet<>(membershipRepository.findActiveClubIdsByUserId(actor.id()));
        ids.addAll(authorizationService.getPermittedClubIds(actor, EventConstants.PERMISSION_VIEW));
        ids.addAll(authorizationService.getPermittedClubIds(actor, EventConstants.PERMISSION_UPDATE));
        return ids;
    }

    /** Same public rule as the event detail endpoint. */
    private static boolean isPublic(Event event) {
        return (event.isAllowCtv() || event.isAllowPublicAttendees())
                && PUBLISHED_STATUSES.contains(event.getStatus());
    }

    public static String normalizeVenue(String raw) {
        if (raw == null || raw.isBlank()) return "";
        String folded = Normalizer.normalize(raw.strip(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .replace('đ', 'd')
                .replace('Đ', 'D')
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", " ")
                .strip();
        return folded;
    }

    private static boolean venuesOverlap(String a, String b) {
        if (a.equals(b)) return true;
        if (a.length() >= 4 && b.contains(a)) return true;
        return b.length() >= 4 && a.contains(b);
    }

    private static String formatCampusLabel(CampusZone zone) {
        if (zone == null) return "";
        return switch (zone) {
            case MY_DINH -> "Cơ sở Mỹ Đình";
            case HOA_LAC -> "Cơ sở Hòa Lạc";
            case BOTH -> "Cả hai cơ sở";
            case EXTERNAL -> "Ngoài trường";
            case TBD -> "Chưa chốt cơ sở";
        };
    }
}
