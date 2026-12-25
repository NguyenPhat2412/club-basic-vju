package com.vju.club.service.impl;

import com.vju.club.common.EventConstants;
import com.vju.club.dto.CoHostAndCampaignDtos.CoHostInviteItem;
import com.vju.club.dto.CoHostAndCampaignDtos.EventCoHostDetailResponse;
import com.vju.club.dto.CoHostAndCampaignDtos.InviteCoHostsRequest;
import com.vju.club.dto.CoHostAndCampaignDtos.RespondCoHostRequest;
import com.vju.club.entity.Club;
import com.vju.club.entity.Event;
import com.vju.club.entity.EventCoHost;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.ClubStatus;
import com.vju.club.enums.CoHostStatus;
import com.vju.club.enums.EventStatus;
import com.vju.club.error.ApiException;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.EventCoHostRepository;
import com.vju.club.repository.EventRepository;
import com.vju.club.repository.MembershipRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.security.YouthUnionAuthorizationSupport;
import com.vju.club.service.AuditService;
import com.vju.club.service.EventCoHostService;
import com.vju.club.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class EventCoHostServiceImpl implements EventCoHostService {

    private final EventRepository eventRepository;
    private final ClubRepository clubRepository;
    private final EventCoHostRepository coHostRepository;
    private final MembershipRepository membershipRepository;
    private final PermissionAuthorizationService authorizationService;
    private final YouthUnionAuthorizationSupport youthUnionAuth;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public List<EventCoHostDetailResponse> listForEvent(Actor actor, UUID eventId) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        Event event = eventRepository.findWithRelationsById(eventId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "EVENT_NOT_FOUND", "Event not found"));
        List<EventCoHost> rows = coHostRepository.findByEventIdOrderByCreatedAtAsc(eventId);
        boolean allowed = authorizationService.hasPermission(actor, EventConstants.PERMISSION_VIEW, event.getClub().getId(), null)
                || youthUnionAuth.hasYouthUnionPermission(actor, EventConstants.PERMISSION_VIEW)
                || rows.stream().anyMatch(ch ->
                authorizationService.hasPermission(actor, EventConstants.PERMISSION_COHOST, ch.getClubId(), null)
                        || authorizationService.hasPermission(actor, EventConstants.PERMISSION_VIEW, ch.getClubId(), null));
        if (!allowed) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied");
        }
        return rows.stream().map(ch -> toResponse(event, ch)).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<EventCoHostDetailResponse> listForClub(Actor actor, UUID clubId) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        boolean allowed = authorizationService.hasPermission(actor, EventConstants.PERMISSION_COHOST, clubId, null)
                || authorizationService.hasPermission(actor, EventConstants.PERMISSION_VIEW, clubId, null)
                || youthUnionAuth.hasYouthUnionPermission(actor, EventConstants.PERMISSION_VIEW);
        if (!allowed) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied");
        }
        return coHostRepository.findByClubIdAndStatusInOrderByCreatedAtDesc(
                        clubId, List.of(CoHostStatus.INVITED, CoHostStatus.ACCEPTED, CoHostStatus.DECLINED))
                .stream()
                .map(ch -> toResponse(ch.getEvent(), ch))
                .toList();
    }

    @Override
    @Transactional
    public List<EventCoHostDetailResponse> inviteCoHosts(Actor actor, UUID clubId, UUID eventId, InviteCoHostsRequest request) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        Event event = eventRepository.findWithRelationsById(eventId)
                .filter(e -> e.getClub().getId().equals(clubId))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "EVENT_NOT_FOUND", "Event not found"));
        boolean hostAllowed = authorizationService.hasPermission(actor, EventConstants.PERMISSION_COHOST, clubId, null)
                || authorizationService.hasPermission(actor, EventConstants.PERMISSION_UPDATE, clubId, null);
        if (!hostAllowed) {
            throw new ApiException(HttpStatus.FORBIDDEN, "HOST_CLUB_ONLY",
                    "Chỉ Ban chủ nhiệm CLB chủ trì sự kiện mới có quyền mời đơn vị đồng tổ chức");
        }
        if (event.getStatus() == EventStatus.CANCELLED || event.getStatus() == EventStatus.COMPLETED) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_EVENT_STATUS_TRANSITION",
                    "Không thể mời đồng tổ chức cho sự kiện đã hoàn tất hoặc đã hủy");
        }

        OffsetDateTime now = OffsetDateTime.now(clock);
        for (CoHostInviteItem item : request.invitations()) {
            UUID targetClubId = item.clubId();
            if (clubId.equals(targetClubId)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "SELF_COHOST_NOT_ALLOWED",
                        "Không thể tự mời chính CLB chủ trì làm đơn vị đồng tổ chức");
            }
            Club targetClub = clubRepository.findById(targetClubId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CLUB_NOT_FOUND", "CLB được mời không tồn tại"));
            if (targetClub.getStatus() != ClubStatus.ACTIVE) {
                throw new ApiException(HttpStatus.CONFLICT, "CLUB_INACTIVE",
                        "Không thể mời CLB đang ngừng hoạt động: " + targetClub.getName());
            }

            Optional<EventCoHost> existingOpt = coHostRepository.findByEventIdAndClubId(eventId, targetClubId);
            String roleNote = trimToNull(item.roleNote());
            EventCoHost saved;
            if (existingOpt.isPresent()) {
                EventCoHost existing = existingOpt.get();
                if (existing.getStatus() == CoHostStatus.INVITED || existing.getStatus() == CoHostStatus.ACCEPTED) {
                    throw new ApiException(HttpStatus.CONFLICT, "COHOST_ALREADY_EXISTS",
                            "CLB \"" + targetClub.getName() + "\" đã được mời hoặc đang đồng tổ chức sự kiện này");
                }
                // Re-invite previously DECLINED or REMOVED co-host cleanly
                existing.setStatus(CoHostStatus.INVITED);
                existing.setRoleNote(roleNote);
                existing.setResponseNote(null);
                existing.setInvitedBy(actor.id());
                existing.setRespondedBy(null);
                existing.setRespondedAt(null);
                saved = coHostRepository.save(existing);
            } else {
                EventCoHost ch = new EventCoHost();
                ch.setEventId(eventId);
                ch.setClubId(targetClubId);
                ch.setStatus(CoHostStatus.INVITED);
                ch.setRoleNote(roleNote);
                ch.setInvitedBy(actor.id());
                ch.setCreatedAt(now);
                saved = coHostRepository.save(ch);
            }

            notifyClubOfficers(targetClubId,
                    "Lời mời đồng tổ chức sự kiện: " + event.getTitle(),
                    event.getClub().getName() + " mời CLB bạn đồng tổ chức sự kiện \"" + event.getTitle() + "\""
                            + (roleNote != null ? " (Vai trò: " + roleNote + ")" : ""),
                    eventId,
                    "COHOST_INVITE:" + eventId + ":" + targetClubId + ":" + now.toEpochSecond());
            auditService.record(actor.id(), AuditAction.EVENT_COHOST_INVITED, eventId, targetClubId,
                    null, Map.of("coHostClubId", targetClubId.toString(), "status", saved.getStatus().name()));
        }
        coHostRepository.flush();
        return coHostRepository.findByEventIdOrderByCreatedAtAsc(eventId).stream()
                .map(ch -> toResponse(event, ch))
                .toList();
    }

    @Override
    @Transactional
    public EventCoHostDetailResponse respond(Actor actor, UUID eventId, UUID coHostClubId, RespondCoHostRequest request) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        Event event = eventRepository.findWithRelationsById(eventId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "EVENT_NOT_FOUND", "Event not found"));
        EventCoHost ch = coHostRepository.findByEventIdAndClubId(eventId, coHostClubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COHOST_NOT_FOUND",
                        "Không tìm thấy lời mời đồng tổ chức cho CLB này"));

        CoHostStatus target = request.status();
        String note = trimToNull(request.responseNote());
        boolean isCoHostOfficer = authorizationService.hasPermission(actor, EventConstants.PERMISSION_COHOST, coHostClubId, null)
                || authorizationService.hasPermission(actor, EventConstants.PERMISSION_UPDATE, coHostClubId, null);
        boolean isHostOfficer = authorizationService.hasPermission(actor, EventConstants.PERMISSION_COHOST, event.getClub().getId(), null)
                || authorizationService.hasPermission(actor, EventConstants.PERMISSION_UPDATE, event.getClub().getId(), null);

        if (target == CoHostStatus.ACCEPTED || target == CoHostStatus.DECLINED) {
            if (!isCoHostOfficer) {
                throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED",
                        "Chỉ BCN CLB được mời mới có quyền chấp nhận hoặc từ chối lời mời đồng tổ chức");
            }
            if (ch.getStatus() != CoHostStatus.INVITED) {
                throw new ApiException(HttpStatus.CONFLICT, "INVALID_COHOST_TRANSITION",
                        "Lời mời đồng tổ chức không ở trạng thái Chờ phản hồi");
            }
            if (target == CoHostStatus.DECLINED && (note == null || note.length() < 10)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "NOTE_REQUIRED",
                        "Vui lòng nhập lý do từ chối đồng tổ chức tối thiểu 10 ký tự");
            }
        } else if (target == CoHostStatus.REMOVED) {
            if (!isCoHostOfficer && !isHostOfficer) {
                throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED",
                        "Chỉ CLB chủ trì hoặc CLB đồng tổ chức mới có quyền rút khỏi phối hợp");
            }
            if (ch.getStatus() == CoHostStatus.REMOVED) {
                return toResponse(event, ch);
            }
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_COHOST_TRANSITION",
                    "Trạng thái phản hồi đồng tổ chức không hợp lệ");
        }

        CoHostStatus prev = ch.getStatus();
        OffsetDateTime now = OffsetDateTime.now(clock);
        ch.setStatus(target);
        ch.setResponseNote(note);
        ch.setRespondedBy(actor.id());
        ch.setRespondedAt(now);
        EventCoHost saved = coHostRepository.saveAndFlush(ch);

        Club coHostClub = clubRepository.findById(coHostClubId).orElse(ch.getClub());
        String clubLabel = coHostClub == null ? coHostClubId.toString() : coHostClub.getName();
        String msg = switch (target) {
            case ACCEPTED -> clubLabel + " đã chấp nhận đồng tổ chức sự kiện \"" + event.getTitle() + "\".";
            case DECLINED -> clubLabel + " từ chối lời mời đồng tổ chức sự kiện \"" + event.getTitle() + "\": " + note;
            case REMOVED -> clubLabel + " đã rút khỏi vai trò đồng tổ chức sự kiện \"" + event.getTitle()
                    + "\". Vui lòng rà soát các công việc được phân công cho đơn vị này.";
            default -> "";
        };
        notifyClubOfficers(event.getClub().getId(),
                "Cập nhật đồng tổ chức: " + event.getTitle(),
                msg,
                eventId,
                "COHOST_RESP:" + eventId + ":" + coHostClubId + ":" + target.name() + ":" + now.toEpochSecond());

        auditService.record(actor.id(),
                target == CoHostStatus.REMOVED ? AuditAction.EVENT_COHOST_REMOVED : AuditAction.EVENT_COHOST_RESPONDED,
                eventId, coHostClubId,
                Map.of("status", prev.name()),
                Map.of("status", target.name(), "note", note == null ? "" : note));
        return toResponse(event, saved);
    }

    private void notifyClubOfficers(UUID clubId, String title, String body, UUID refId, String dedupKey) {
        List<UUID> memberIds = membershipRepository.findActiveUserIdsByClubId(clubId);
        for (UUID uid : memberIds) {
            Actor candidate = new Actor(uid);
            if (authorizationService.hasPermission(candidate, EventConstants.PERMISSION_COHOST, clubId, null)
                    || authorizationService.hasPermission(candidate, EventConstants.PERMISSION_UPDATE, clubId, null)) {
                notificationService.create(uid, title, body, "EVENT", refId, dedupKey + ":" + uid);
            }
        }
    }

    private EventCoHostDetailResponse toResponse(Event event, EventCoHost ch) {
        Club coHostClub = ch.getClub() != null ? ch.getClub() : clubRepository.findById(ch.getClubId()).orElse(null);
        return new EventCoHostDetailResponse(
                event.getId(),
                event.getTitle(),
                event.getClub().getId(),
                event.getClub().getCode(),
                event.getClub().getName(),
                ch.getClubId(),
                coHostClub == null ? null : coHostClub.getCode(),
                coHostClub == null ? null : coHostClub.getName(),
                ch.getStatus(),
                ch.getRoleNote(),
                ch.getResponseNote(),
                ch.getInvitedBy(),
                ch.getRespondedBy(),
                ch.getRespondedAt(),
                ch.getCreatedAt()
        );
    }

    private static String trimToNull(String raw) {
        if (raw == null) return null;
        String s = raw.strip();
        return s.isEmpty() ? null : s;
    }
}
