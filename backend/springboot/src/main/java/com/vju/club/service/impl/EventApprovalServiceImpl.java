package com.vju.club.service.impl;

import com.vju.club.common.EventConstants;
import com.vju.club.common.OffsetLimitRequest;
import com.vju.club.config.CacheConfig;
import com.vju.club.config.RuntimeIntegrationConfig;
import com.vju.club.service.TelegramAlertService;
import com.vju.club.service.TelegramAlertService.InlineButton;
import org.springframework.beans.factory.annotation.Autowired;
import com.vju.club.dto.EventApprovalDtos.ApproveEventRequest;
import com.vju.club.dto.EventApprovalDtos.RequestRevisionRequest;
import com.vju.club.dto.EventApprovalDtos.SubmitApprovalRequest;
import com.vju.club.dto.response.EventResponse;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.Event;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.EventStatus;
import com.vju.club.error.ApiException;
import com.vju.club.mapper.EventMapper;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.EventRepository;
import com.vju.club.repository.MembershipRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.AuditService;
import com.vju.club.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class EventApprovalServiceImpl {
    private static final String DOAN_VJU_CODE = "DOANVJU";
    private static final List<String> OWN_EVENT_PERMISSIONS = List.of(
            EventConstants.PERMISSION_UPDATE,
            EventConstants.PERMISSION_CREATE);

    private final EventRepository eventRepository;
    private final ClubRepository clubRepository;
    private final MembershipRepository membershipRepository;
    private final PermissionAuthorizationService authorizationService;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final EventMapper eventMapper;
    private final Clock clock;

    @Autowired(required = false)
    private TelegramAlertService telegramAlertService;

    @Autowired(required = false)
    private RuntimeIntegrationConfig runtimeIntegrationConfig;

    @Transactional
    @CacheEvict(cacheNames = CacheConfig.CACHE_PUBLIC_EVENTS, allEntries = true)
    public EventResponse submitForApproval(Actor actor, UUID clubId, UUID eventId, SubmitApprovalRequest request) {
        Event event = eventRepository.findWithRelationsById(eventId)
                .filter(e -> e.getClub().getId().equals(clubId))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "EVENT_NOT_FOUND", "Event not found"));
        UUID deptId = event.getDepartment() == null ? null : event.getDepartment().getId();
        boolean allowed = authorizationService.hasPermission(actor, EventConstants.PERMISSION_UPDATE, clubId, deptId)
                || authorizationService.hasPermission(actor, EventConstants.PERMISSION_CREATE, clubId, deptId);
        if (!allowed) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied");
        }
        if (event.getStatus() != EventStatus.DRAFT && event.getStatus() != EventStatus.REVISION_REQUESTED) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_EVENT_STATUS_TRANSITION",
                    "Chỉ sự kiện ở trạng thái Nháp hoặc Yêu cầu sửa mới có thể gửi Đoàn duyệt");
        }

        OffsetDateTime now = OffsetDateTime.now(clock);
        EventStatus previous = event.getStatus();
        String note = request != null && request.note() != null && !request.note().isBlank()
                ? request.note().strip() : null;

        event.setStatus(EventStatus.PENDING_APPROVAL);
        event.setSubmittedForApprovalAt(now);
        event.setSubmittedForApprovalBy(actor.id());
        event.setApprovalNote(note);
        Event saved = eventRepository.saveAndFlush(event);

        notifyYouthUnionApprovers(saved);
        notifyTelegramApprovalSubmitted(saved, note);
        recordAudit(actor.id(), AuditAction.EVENT_SUBMITTED_FOR_APPROVAL, saved, previous, note);
        return eventMapper.toResponse(saved);
    }

    private void notifyTelegramApprovalSubmitted(Event event, String note) {
        if (telegramAlertService == null || runtimeIntegrationConfig == null) return;
        var cfg = runtimeIntegrationConfig.telegram();
        if (!cfg.isActive() || !cfg.alertOnEventApproval()) return;
        boolean hasDates = event.getStartTime() != null && event.getEndTime() != null;
        String timeStr = hasDates
                ? event.getStartTime().toString()
                : (event.getTentativeTimeLabel() != null ? event.getTentativeTimeLabel() : "Chưa chốt lịch");
        String budgetStr = event.getRequestedBudgetVnd() != null && event.getRequestedBudgetVnd() > 0
                ? String.format("%,d đ", event.getRequestedBudgetVnd())
                : "Không đề xuất";
        String body = """
                • Mã SK: <code>#EV:%s</code>
                • Đơn vị: <b>%s</b> (%s)
                • Sự kiện: <b>%s</b>
                • Thời gian: <code>%s</code>
                • Kinh phí đề xuất: <code>%s</code>%s
                <i>✏️ Reply trực tiếp tin nhắn này để gửi Yêu cầu chỉnh sửa cho CLB.</i>"""
                .formatted(
                        event.getId(),
                        TelegramAlertServiceImpl.escapeHtml(event.getClub().getCode()),
                        TelegramAlertServiceImpl.escapeHtml(event.getClub().getName()),
                        TelegramAlertServiceImpl.escapeHtml(event.getTitle()),
                        TelegramAlertServiceImpl.escapeHtml(timeStr),
                        TelegramAlertServiceImpl.escapeHtml(budgetStr),
                        note == null ? "" : "\n• Ghi chú CLB: " + TelegramAlertServiceImpl.escapeHtml(note));
        List<InlineButton> row1 = new ArrayList<>();
        row1.add(new InlineButton("✅ Duyệt kế hoạch", "ev:ap:" + event.getId()));
        if (hasDates) {
            row1.add(new InlineButton("🚀 Duyệt & Mở ĐK", "ev:ao:" + event.getId()));
        }
        List<List<InlineButton>> kb = List.of(row1, List.of(new InlineButton("📋 Hàng đợi duyệt", "menu:queue")));
        telegramAlertService.sendInteractiveAlertAsync(
                "event-approval:" + event.getId(),
                "Đề xuất duyệt sự kiện (" + event.getClub().getCode() + ")",
                body,
                kb);
    }

    @Transactional(readOnly = true)
    public PageResponse<EventResponse> listApprovalQueue(Actor actor, int offset, int limit) {
        requireYouthUnionOrGlobalApprover(actor);
        var page = eventRepository.findByStatusOrderByApprovalQueue(
                EventStatus.PENDING_APPROVAL,
                new OffsetLimitRequest(offset, limit, Sort.unsorted())
        );
        List<EventResponse> items = page.getContent().stream().map(eventMapper::toResponse).toList();
        return new PageResponse<>(items, page.getTotalElements(), offset, limit);
    }

    @Transactional
    @CacheEvict(cacheNames = CacheConfig.CACHE_PUBLIC_EVENTS, allEntries = true)
    public EventResponse approve(Actor actor, UUID eventId, ApproveEventRequest request) {
        requireYouthUnionOrGlobalApprover(actor);
        Event event = eventRepository.findWithRelationsById(eventId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "EVENT_NOT_FOUND", "Event not found"));
        if (event.getStatus() != EventStatus.PENDING_APPROVAL) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_EVENT_STATUS_TRANSITION",
                    "Sự kiện không ở trạng thái Chờ Đoàn duyệt");
        }
        if (runsClub(actor, event.getClub().getId())
                || (actor.id().equals(event.getSubmittedForApprovalBy())
                && !authorizationService.hasGlobalPermission(actor, EventConstants.PERMISSION_APPROVE))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "SELF_APPROVAL_NOT_ALLOWED",
                    "Bạn đang điều hành CLB này nên không thể tự duyệt sự kiện. Cần một cán bộ Đoàn khác duyệt");
        }

        OffsetDateTime now = OffsetDateTime.now(clock);
        EventStatus previous = event.getStatus();
        boolean planOnly = Boolean.TRUE.equals(request != null ? request.planOnly() : null)
                || event.getStartTime() == null || event.getEndTime() == null || event.getRegistrationDeadline() == null;
        EventStatus targetStatus = planOnly
                ? EventStatus.PLAN_APPROVED
                : ((event.getRegistrationDeadline() != null && !event.getRegistrationDeadline().isAfter(now))
                        ? EventStatus.CLOSED_REGISTRATION
                        : EventStatus.OPEN_REGISTRATION);
        String note = request != null && request.note() != null && !request.note().isBlank()
                ? request.note().strip() : null;

        event.setStatus(targetStatus);
        event.setApprovedBy(actor.id());
        event.setApprovedAt(now);
        event.setApprovalNote(note);
        Event saved = eventRepository.saveAndFlush(event);

        String notifTitle = planOnly
                ? "Đoàn đã duyệt kế hoạch: " + saved.getTitle()
                : "Đoàn đã phê duyệt sự kiện: " + saved.getTitle();
        String notifBody = planOnly
                ? "Kế hoạch \"" + saved.getTitle() + "\" của " + saved.getClub().getName()
                        + " đã được Đoàn Thanh niên phê duyệt. CLB có thể chốt ngày/giờ cụ thể và mở đăng ký khi sẵn sàng."
                        + (note != null ? " Ghi chú: " + note : "")
                : "Sự kiện \"" + saved.getTitle() + "\" của " + saved.getClub().getName()
                        + " đã được Đoàn Thanh niên phê duyệt và mở đăng ký."
                        + (note != null ? " Ghi chú: " + note : "");
        notifySubmitter(saved, notifTitle, notifBody,
                "EVENT_APPROVED:" + saved.getId() + ":" + now.toEpochSecond());

        recordAudit(actor.id(), AuditAction.EVENT_APPROVED, saved, previous, note);
        return eventMapper.toResponse(saved);
    }

    @Transactional
    @CacheEvict(cacheNames = CacheConfig.CACHE_PUBLIC_EVENTS, allEntries = true)
    public EventResponse openRegistrationFromApprovedPlan(Actor actor, UUID clubId, UUID eventId) {
        Event event = eventRepository.findWithRelationsById(eventId)
                .filter(e -> e.getClub().getId().equals(clubId))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "EVENT_NOT_FOUND", "Event not found"));
        UUID deptId = event.getDepartment() == null ? null : event.getDepartment().getId();
        boolean allowed = isApprover(actor)
                || authorizationService.hasPermission(actor, EventConstants.PERMISSION_UPDATE, clubId, deptId);
        if (!allowed) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied");
        }
        if (event.getStatus() != EventStatus.PLAN_APPROVED) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_EVENT_STATUS_TRANSITION",
                    "Chỉ kế hoạch ở trạng thái Đã duyệt kế hoạch mới có thể mở đăng ký theo luồng này");
        }
        OffsetDateTime now = OffsetDateTime.now(clock);
        EventPlanningSupport.validateTimestampsForStatus(
                event.getStartTime(),
                event.getEndTime(),
                event.getRegistrationDeadline(),
                event.getTentativeTimeLabel(),
                EventStatus.OPEN_REGISTRATION,
                false,
                now
        );
        if (!event.getEndTime().isAfter(now)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EVENT_TIME",
                    "Thời gian kết thúc sự kiện đã qua, vui lòng cập nhật lịch mới trước khi mở đăng ký");
        }
        EventStatus previous = event.getStatus();
        EventStatus targetStatus = !event.getRegistrationDeadline().isAfter(now)
                ? EventStatus.CLOSED_REGISTRATION
                : EventStatus.OPEN_REGISTRATION;
        event.setStatus(targetStatus);
        Event saved = eventRepository.saveAndFlush(event);
        recordAudit(actor.id(), AuditAction.EVENT_UPDATED, saved, previous, "OPENED_FROM_APPROVED_PLAN");
        return eventMapper.toResponse(saved);
    }

    @Transactional
    @CacheEvict(cacheNames = CacheConfig.CACHE_PUBLIC_EVENTS, allEntries = true)
    public EventResponse requestRevision(Actor actor, UUID eventId, RequestRevisionRequest request) {
        requireYouthUnionOrGlobalApprover(actor);
        Event event = eventRepository.findWithRelationsById(eventId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "EVENT_NOT_FOUND", "Event not found"));
        if (event.getStatus() != EventStatus.PENDING_APPROVAL) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_EVENT_STATUS_TRANSITION",
                    "Chỉ sự kiện đang Chờ Đoàn duyệt mới có thể gửi yêu cầu chỉnh sửa");
        }

        OffsetDateTime now = OffsetDateTime.now(clock);
        EventStatus previous = event.getStatus();
        String note = request.note().strip();

        event.setStatus(EventStatus.REVISION_REQUESTED);
        event.setApprovalNote(note);
        Event saved = eventRepository.saveAndFlush(event);

        notifySubmitter(saved,
                "Yêu cầu chỉnh sửa sự kiện: " + saved.getTitle(),
                "Đoàn Thanh niên đề nghị chỉnh sửa kế hoạch sự kiện \"" + saved.getTitle() + "\". Nội dung: " + note,
                "EVENT_REVISION:" + saved.getId() + ":" + now.toEpochSecond());

        recordAudit(actor.id(), AuditAction.EVENT_REVISION_REQUESTED, saved, previous, note);
        return eventMapper.toResponse(saved);
    }

    private void requireYouthUnionOrGlobalApprover(Actor actor) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        if (!isApprover(actor)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED",
                    "Chỉ cán bộ Đoàn Thanh niên hoặc Quản trị hệ thống mới có quyền phê duyệt sự kiện");
        }
    }

    /** Holders of event.approve for the whole Youth Union, or globally. */
    public boolean isApprover(Actor actor) {
        if (actor == null) {
            return false;
        }
        return authorizationService.hasGlobalPermission(actor, EventConstants.PERMISSION_APPROVE)
                || clubRepository.findByCodeIgnoreCase(DOAN_VJU_CODE)
                .map(dtn -> authorizationService.hasPermission(actor, EventConstants.PERMISSION_APPROVE, dtn.getId(), null))
                .orElse(false);
    }

    /** Whether the actor may open this club's events, or change approved training points, without someone else approving. */
    public boolean canOpenDirectly(Actor actor, Club club) {
        if (DOAN_VJU_CODE.equalsIgnoreCase(club.getCode())) {
            return isApprover(actor) || OWN_EVENT_PERMISSIONS.stream()
                    .anyMatch(key -> authorizationService.hasPermission(actor, key, club.getId(), null));
        }
        return isApprover(actor) && !runsClub(actor, club.getId());
    }

    /** Holds event rights in the club itself. Global approvers are exempt so that approval can never get stuck. */
    private boolean runsClub(Actor actor, UUID clubId) {
        return !authorizationService.hasGlobalPermission(actor, EventConstants.PERMISSION_APPROVE)
                && authorizationService.holdsWithinClub(actor, OWN_EVENT_PERMISSIONS, clubId);
    }

    public void notifyYouthUnionApprovers(Event event) {
        Club dtn = clubRepository.findByCodeIgnoreCase(DOAN_VJU_CODE).orElse(null);
        if (dtn == null) {
            return;
        }
        List<UUID> recipientIds = membershipRepository.findActiveUserIdsWithClubPermission(
                dtn.getId(), List.of(EventConstants.PERMISSION_APPROVE));
        for (UUID uid : recipientIds) {
            if (uid.equals(event.getSubmittedForApprovalBy())) {
                continue;
            }
            notificationService.create(
                    uid,
                    "Đề xuất sự kiện chờ duyệt: " + event.getTitle(),
                    event.getClub().getName() + " vừa gửi duyệt sự kiện \"" + event.getTitle() + "\".",
                    "EVENT",
                    event.getId(),
                    "EVENT_SUBMIT_APPROVAL:" + event.getId() + ":" + event.getSubmittedForApprovalAt().toEpochSecond()
            );
        }
    }

    private void notifySubmitter(Event event, String title, String body, String dedupKey) {
        UUID recipientId = event.getSubmittedForApprovalBy() != null
                ? event.getSubmittedForApprovalBy()
                : event.getCreatedBy();
        if (recipientId != null) {
            notificationService.create(recipientId, title, body, "EVENT", event.getId(), dedupKey);
        }
    }

    private void recordAudit(UUID actorId, AuditAction action, Event event, EventStatus previous, String note) {
        Map<String, Object> before = Map.of("status", previous.name());
        Map<String, Object> after = new LinkedHashMap<>();
        after.put("status", event.getStatus().name());
        if (note != null) {
            after.put("approvalNote", note);
        }
        auditService.record(actorId, action, event.getId(), event.getClub().getId(), before, after);
    }
}
