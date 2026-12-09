package com.vju.club.service.impl;

import com.vju.club.common.AcademicTermUtil;
import com.vju.club.common.DirectiveConstants;
import com.vju.club.common.OffsetLimitRequest;
import com.vju.club.dto.DirectiveDtos.*;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.entity.*;
import com.vju.club.enums.*;
import com.vju.club.error.ApiException;
import com.vju.club.repository.*;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.security.YouthUnionAuthorizationSupport;
import com.vju.club.service.AuditService;
import com.vju.club.service.DirectiveService;
import com.vju.club.service.NotificationService;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DirectiveServiceImpl implements DirectiveService {

    private final YouthUnionDirectiveRepository directiveRepository;
    private final DirectiveClubAssignmentRepository assignmentRepository;
    private final ClubRepository clubRepository;
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final EventRepository eventRepository;
    private final DocumentRepository documentRepository;
    private final MembershipRepository membershipRepository;
    private final PermissionAuthorizationService authorizationService;
    private final YouthUnionAuthorizationSupport youthUnionAuth;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final EntityManager entityManager;
    private final Clock clock;

    @Override
    @Transactional
    public DirectiveResponse create(Actor actor, CreateDirectiveRequest request) {
        youthUnionAuth.requireYouthUnionPermission(actor, DirectiveConstants.PERMISSION_CREATE, request.ownerDepartmentId());
        if (request.sourceType() == EventSourceType.CLUB_INITIATIVE) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SOURCE_TYPE",
                    "Kế hoạch chỉ đạo chỉ chấp nhận nguồn Thường niên Đoàn VJU hoặc Đoàn – Hội VNU");
        }
        OffsetDateTime now = OffsetDateTime.now(clock);
        if (!request.dueAt().isAfter(now)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DUE_DATE",
                    "Hạn hoàn thành kế hoạch phải ở tương lai");
        }
        boolean issueNow = Boolean.TRUE.equals(request.issueImmediately());
        if (issueNow) {
            youthUnionAuth.requireYouthUnionPermission(actor, DirectiveConstants.PERMISSION_MANAGE, null);
        }

        User ownerUser = userRepository.findById(actor.id())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
        Department ownerDept = resolveOwnerDepartment(request.ownerDepartmentId());
        Event campaignEvent = resolveCampaignEvent(request.campaignEventId());
        Document attachmentDoc = resolveAttachmentDocument(request.attachmentDocumentId());
        String term = AcademicTermUtil.normalizeAndValidate(request.academicTerm());

        List<Club> targetClubs = resolveTargetClubs(request.targetClubIds());
        if (issueNow && targetClubs.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "DIRECTIVE_REQUIRES_AT_LEAST_ONE_CLUB",
                    "Cần chọn ít nhất 1 CLB phụ trách trước khi ban hành kế hoạch");
        }

        YouthUnionDirective directive = new YouthUnionDirective();
        directive.setCode(generateDirectiveCode(request.sourceType(), now));
        directive.setTitle(request.title().strip());
        directive.setDescription(trimToNull(request.description()));
        directive.setSourceType(request.sourceType());
        directive.setExternalRefNo(trimToNull(request.externalRefNo()));
        directive.setOwnerDepartment(ownerDept);
        directive.setOwnerUser(ownerUser);
        directive.setCampaignEvent(campaignEvent);
        directive.setAttachmentDocument(attachmentDoc);
        directive.setAcademicTerm(term);
        directive.setDueAt(request.dueAt());
        directive.setStatus(issueNow ? DirectiveStatus.ISSUED : DirectiveStatus.DRAFT);
        directive.setCreatedBy(actor.id());
        directive.setUpdatedBy(actor.id());
        YouthUnionDirective saved = directiveRepository.saveAndFlush(directive);

        List<DirectiveClubAssignment> createdAssignments = new ArrayList<>();
        for (Club club : targetClubs) {
            DirectiveClubAssignment a = new DirectiveClubAssignment();
            a.setDirective(saved);
            a.setClub(club);
            a.setStatus(DirectiveAssignmentStatus.ASSIGNED);
            a.setCreatedBy(actor.id());
            a.setUpdatedBy(actor.id());
            createdAssignments.add(assignmentRepository.save(a));
        }
        assignmentRepository.flush();

        if (issueNow) {
            notifyAssignedClubs(saved, createdAssignments, "Đoàn triển khai kế hoạch mới: " + saved.getTitle());
        }
        auditService.record(actor.id(),
                issueNow ? AuditAction.DIRECTIVE_ISSUED : AuditAction.DIRECTIVE_CREATED,
                saved.getId(),
                youthUnionAuth.findYouthUnionClub().map(Club::getId).orElse(null),
                null,
                Map.of("code", saved.getCode(), "status", saved.getStatus().name(), "clubCount", createdAssignments.size()));

        return toResponse(saved, createdAssignments);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<DirectiveResponse> list(
            Actor actor,
            EventSourceType sourceType,
            DirectiveStatus status,
            String academicTerm,
            UUID clubId,
            UUID ownerDepartmentId,
            int offset,
            int limit
    ) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        String term = AcademicTermUtil.normalizeAndValidate(academicTerm);
        int clampedLimit = Math.max(1, Math.min(100, limit));
        int safeOffset = Math.max(0, offset);
        OffsetLimitRequest pageReq = new OffsetLimitRequest(safeOffset, clampedLimit, Sort.unsorted());

        boolean isYuViewer = youthUnionAuth.hasYouthUnionPermission(actor, DirectiveConstants.PERMISSION_VIEW);
        Page<YouthUnionDirective> page;
        Set<UUID> clubFilterScope = null;
        if (isYuViewer) {
            page = directiveRepository.searchAll(sourceType, status, term, ownerDepartmentId, clubId, pageReq);
        } else {
            Set<UUID> permitted = new LinkedHashSet<>();
            permitted.addAll(youthUnionAuth.getPermittedClubsIncludingDepartment(actor, DirectiveConstants.PERMISSION_VIEW));
            permitted.addAll(youthUnionAuth.getPermittedClubsIncludingDepartment(actor, DirectiveConstants.PERMISSION_RESPOND));
            if (permitted.isEmpty()) {
                throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied");
            }
            if (clubId != null && !permitted.contains(clubId)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied");
            }
            clubFilterScope = permitted;
            page = directiveRepository.searchForClubs(permitted, sourceType, status, term, clubId, pageReq);
        }

        List<YouthUnionDirective> items = page.getContent();
        Map<UUID, List<DirectiveClubAssignment>> byDirective = items.isEmpty()
                ? Map.of()
                : assignmentRepository.findByDirective_IdIn(items.stream().map(YouthUnionDirective::getId).toList())
                .stream().collect(Collectors.groupingBy(a -> a.getDirective().getId()));

        final Set<UUID> visibleClubs = clubFilterScope;
        List<DirectiveResponse> responses = items.stream()
                .map(d -> {
                    List<DirectiveClubAssignment> assigns = byDirective.getOrDefault(d.getId(), List.of());
                    if (visibleClubs != null) {
                        assigns = assigns.stream().filter(a -> visibleClubs.contains(a.getClub().getId())).toList();
                    }
                    return toResponse(d, assigns);
                })
                .toList();
        return new PageResponse<>(responses, page.getTotalElements(), safeOffset, clampedLimit);
    }

    @Override
    @Transactional(readOnly = true)
    public DirectiveResponse get(Actor actor, UUID directiveId) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        YouthUnionDirective directive = directiveRepository.findWithRelationsById(directiveId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DIRECTIVE_NOT_FOUND", "Directive not found"));
        List<DirectiveClubAssignment> assigns = assignmentRepository.findByDirective_IdOrderByCreatedAtAsc(directiveId);
        boolean isYuViewer = youthUnionAuth.hasYouthUnionPermission(actor, DirectiveConstants.PERMISSION_VIEW);
        if (isYuViewer) {
            return toResponse(directive, assigns);
        }
        Set<UUID> permitted = new LinkedHashSet<>();
        permitted.addAll(youthUnionAuth.getPermittedClubsIncludingDepartment(actor, DirectiveConstants.PERMISSION_VIEW));
        permitted.addAll(youthUnionAuth.getPermittedClubsIncludingDepartment(actor, DirectiveConstants.PERMISSION_RESPOND));
        List<DirectiveClubAssignment> scoped = assigns.stream()
                .filter(a -> permitted.contains(a.getClub().getId()))
                .toList();
        if (scoped.isEmpty() || directive.getStatus() == DirectiveStatus.DRAFT) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied");
        }
        return toResponse(directive, scoped);
    }

    @Override
    @Transactional
    public DirectiveResponse update(Actor actor, UUID directiveId, UpdateDirectiveRequest request) {
        youthUnionAuth.requireYouthUnionPermission(actor, DirectiveConstants.PERMISSION_MANAGE, null);
        YouthUnionDirective directive = directiveRepository.findWithRelationsById(directiveId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DIRECTIVE_NOT_FOUND", "Directive not found"));
        if (directive.getStatus() == DirectiveStatus.CANCELLED || directive.getStatus() == DirectiveStatus.COMPLETED) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_DIRECTIVE_TRANSITION",
                    "Không thể chỉnh sửa kế hoạch đã hoàn tất hoặc đã hủy");
        }

        boolean ownerReassigned = false;
        UUID oldOwnerId = directive.getOwnerUser().getId();
        if (request.title() != null && !request.title().isBlank()) {
            directive.setTitle(request.title().strip());
        }
        if (request.description() != null) {
            directive.setDescription(trimToNull(request.description()));
        }
        if (request.sourceType() != null) {
            if (request.sourceType() == EventSourceType.CLUB_INITIATIVE) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SOURCE_TYPE",
                        "Kế hoạch chỉ đạo chỉ chấp nhận nguồn Thường niên Đoàn VJU hoặc Đoàn – Hội VNU");
            }
            directive.setSourceType(request.sourceType());
        }
        if (request.externalRefNo() != null) {
            directive.setExternalRefNo(trimToNull(request.externalRefNo()));
        }
        if (request.ownerDepartmentId() != null) {
            directive.setOwnerDepartment(resolveOwnerDepartment(request.ownerDepartmentId()));
        }
        if (request.ownerUserId() != null && !request.ownerUserId().equals(oldOwnerId)) {
            User newOwner = userRepository.findById(request.ownerUserId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
            directive.setOwnerUser(newOwner);
            ownerReassigned = true;
        }
        if (request.campaignEventId() != null) {
            directive.setCampaignEvent(resolveCampaignEvent(request.campaignEventId()));
        }
        if (request.attachmentDocumentId() != null) {
            directive.setAttachmentDocument(resolveAttachmentDocument(request.attachmentDocumentId()));
        }
        if (request.academicTerm() != null) {
            directive.setAcademicTerm(AcademicTermUtil.normalizeAndValidate(request.academicTerm()));
        }
        if (request.dueAt() != null) {
            directive.setDueAt(request.dueAt());
        }
        directive.setUpdatedBy(actor.id());
        directiveRepository.saveAndFlush(directive);

        if (request.addClubIds() != null && !request.addClubIds().isEmpty()) {
            List<Club> clubsToAdd = resolveTargetClubs(request.addClubIds());
            List<DirectiveClubAssignment> newlyAdded = new ArrayList<>();
            for (Club club : clubsToAdd) {
                Optional<DirectiveClubAssignment> existingOpt =
                        assignmentRepository.findByDirective_IdAndClub_Id(directiveId, club.getId());
                if (existingOpt.isPresent()) {
                    DirectiveClubAssignment existing = existingOpt.get();
                    if (existing.getStatus() == DirectiveAssignmentStatus.DECLINED
                            || existing.getStatus() == DirectiveAssignmentStatus.WITHDRAWN) {
                        existing.setStatus(DirectiveAssignmentStatus.ASSIGNED);
                        existing.setClubNote(null);
                        existing.setUpdatedBy(actor.id());
                        newlyAdded.add(assignmentRepository.save(existing));
                    } else {
                        throw new ApiException(HttpStatus.CONFLICT, "ALREADY_ASSIGNED",
                                "CLB \"" + club.getName() + "\" đã được phân công trong kế hoạch này");
                    }
                } else {
                    DirectiveClubAssignment a = new DirectiveClubAssignment();
                    a.setDirective(directive);
                    a.setClub(club);
                    a.setStatus(DirectiveAssignmentStatus.ASSIGNED);
                    a.setCreatedBy(actor.id());
                    a.setUpdatedBy(actor.id());
                    newlyAdded.add(assignmentRepository.save(a));
                }
            }
            assignmentRepository.flush();
            if (directive.getStatus() != DirectiveStatus.DRAFT) {
                notifyAssignedClubs(directive, newlyAdded, "Đoàn vừa giao kế hoạch triển khai: " + directive.getTitle());
            }
        }

        if (request.withdrawClubIds() != null && !request.withdrawClubIds().isEmpty()) {
            for (UUID clubId : request.withdrawClubIds()) {
                assignmentRepository.findByDirective_IdAndClub_Id(directiveId, clubId).ifPresent(a -> {
                    if (a.getStatus() != DirectiveAssignmentStatus.EVALUATED) {
                        a.setStatus(DirectiveAssignmentStatus.WITHDRAWN);
                        a.setUpdatedBy(actor.id());
                        assignmentRepository.save(a);
                    }
                });
            }
            assignmentRepository.flush();
        }

        List<DirectiveClubAssignment> all = assignmentRepository.findByDirective_IdOrderByCreatedAtAsc(directiveId);
        recomputeDirectiveStatus(directive, all);
        auditService.record(actor.id(),
                ownerReassigned ? AuditAction.DIRECTIVE_REASSIGNED : AuditAction.DIRECTIVE_UPDATED,
                directive.getId(),
                youthUnionAuth.findYouthUnionClub().map(Club::getId).orElse(null),
                Map.of("ownerUserId", oldOwnerId.toString()),
                Map.of("ownerUserId", directive.getOwnerUser().getId().toString(), "status", directive.getStatus().name()));
        return toResponse(directive, all);
    }

    @Override
    @Transactional
    public DirectiveResponse issue(Actor actor, UUID directiveId) {
        youthUnionAuth.requireYouthUnionPermission(actor, DirectiveConstants.PERMISSION_MANAGE, null);
        YouthUnionDirective directive = directiveRepository.findWithRelationsById(directiveId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DIRECTIVE_NOT_FOUND", "Directive not found"));
        if (directive.getStatus() != DirectiveStatus.DRAFT) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_DIRECTIVE_TRANSITION",
                    "Chỉ kế hoạch ở trạng thái Nháp mới có thể ban hành");
        }
        List<DirectiveClubAssignment> assigns = assignmentRepository.findByDirective_IdOrderByCreatedAtAsc(directiveId);
        List<DirectiveClubAssignment> activeAssigns = assigns.stream()
                .filter(a -> a.getStatus() != DirectiveAssignmentStatus.WITHDRAWN)
                .toList();
        if (activeAssigns.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "DIRECTIVE_REQUIRES_AT_LEAST_ONE_CLUB",
                    "Cần chọn ít nhất 1 CLB phụ trách trước khi ban hành kế hoạch");
        }
        directive.setStatus(DirectiveStatus.ISSUED);
        directive.setUpdatedBy(actor.id());
        directiveRepository.saveAndFlush(directive);

        notifyAssignedClubs(directive, activeAssigns, "Đoàn ban hành kế hoạch mới: " + directive.getTitle());
        auditService.record(actor.id(), AuditAction.DIRECTIVE_ISSUED, directive.getId(),
                youthUnionAuth.findYouthUnionClub().map(Club::getId).orElse(null),
                Map.of("status", DirectiveStatus.DRAFT.name()),
                Map.of("status", DirectiveStatus.ISSUED.name(), "clubCount", activeAssigns.size()));
        return toResponse(directive, assigns);
    }

    @Override
    @Transactional
    public DirectiveResponse cancel(Actor actor, UUID directiveId, CancelDirectiveRequest request) {
        youthUnionAuth.requireYouthUnionPermission(actor, DirectiveConstants.PERMISSION_MANAGE, null);
        YouthUnionDirective directive = directiveRepository.findWithRelationsById(directiveId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DIRECTIVE_NOT_FOUND", "Directive not found"));
        if (directive.getStatus() == DirectiveStatus.COMPLETED || directive.getStatus() == DirectiveStatus.CANCELLED) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_DIRECTIVE_TRANSITION",
                    "Không thể hủy kế hoạch đã hoàn tất hoặc đã hủy");
        }
        DirectiveStatus prev = directive.getStatus();
        directive.setStatus(DirectiveStatus.CANCELLED);
        directive.setUpdatedBy(actor.id());
        directiveRepository.saveAndFlush(directive);

        List<DirectiveClubAssignment> assigns = assignmentRepository.findByDirective_IdOrderByCreatedAtAsc(directiveId);
        List<DirectiveClubAssignment> affected = new ArrayList<>();
        for (DirectiveClubAssignment a : assigns) {
            if (a.getStatus() != DirectiveAssignmentStatus.EVALUATED && a.getStatus() != DirectiveAssignmentStatus.WITHDRAWN) {
                a.setStatus(DirectiveAssignmentStatus.WITHDRAWN);
                a.setUpdatedBy(actor.id());
                assignmentRepository.save(a);
                affected.add(a);
            }
        }
        assignmentRepository.flush();
        String reason = request != null ? trimToNull(request.reason()) : null;
        if (!affected.isEmpty()) {
            notifyAssignedClubs(directive, affected,
                    "Thông báo hủy kế hoạch Đoàn: " + directive.getTitle() + (reason != null ? " — " + reason : ""));
        }
        auditService.record(actor.id(), AuditAction.DIRECTIVE_CANCELLED, directive.getId(),
                youthUnionAuth.findYouthUnionClub().map(Club::getId).orElse(null),
                Map.of("status", prev.name()),
                Map.of("status", DirectiveStatus.CANCELLED.name(), "reason", reason == null ? "" : reason));
        return toResponse(directive, assigns);
    }

    @Override
    @Transactional
    public DirectiveResponse remind(Actor actor, UUID directiveId) {
        youthUnionAuth.requireYouthUnionPermission(actor, DirectiveConstants.PERMISSION_MANAGE, null);
        YouthUnionDirective directive = directiveRepository.findWithRelationsById(directiveId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DIRECTIVE_NOT_FOUND", "Directive not found"));
        if (directive.getStatus() != DirectiveStatus.ISSUED && directive.getStatus() != DirectiveStatus.IN_PROGRESS) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_DIRECTIVE_TRANSITION",
                    "Chỉ có thể gửi nhắc hạn cho kế hoạch đang triển khai");
        }
        List<DirectiveClubAssignment> assigns = assignmentRepository.findByDirective_IdOrderByCreatedAtAsc(directiveId);
        List<DirectiveClubAssignment> pending = assigns.stream()
                .filter(a -> a.getStatus() == DirectiveAssignmentStatus.ASSIGNED
                        || a.getStatus() == DirectiveAssignmentStatus.ACCEPTED
                        || a.getStatus() == DirectiveAssignmentStatus.IN_PROGRESS)
                .toList();
        if (!pending.isEmpty()) {
            notifyAssignedClubs(directive, pending,
                    "Nhắc hạn triển khai kế hoạch Đoàn (" + directive.getCode() + "): " + directive.getTitle());
        }
        directive.setReminderSentAt(OffsetDateTime.now(clock));
        directive.setUpdatedBy(actor.id());
        directiveRepository.saveAndFlush(directive);
        auditService.record(actor.id(), AuditAction.DIRECTIVE_REMINDER_SENT, directive.getId(),
                youthUnionAuth.findYouthUnionClub().map(Club::getId).orElse(null),
                null, Map.of("remindedClubs", pending.size()));
        return toResponse(directive, assigns);
    }

    @Override
    @Transactional
    public DirectiveResponse respondAssignment(Actor actor, UUID directiveId, UUID clubId, RespondDirectiveRequest request) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        authorizationService.require(actor, DirectiveConstants.PERMISSION_RESPOND, clubId, null);
        YouthUnionDirective directive = directiveRepository.findWithRelationsById(directiveId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DIRECTIVE_NOT_FOUND", "Directive not found"));
        if (directive.getStatus() != DirectiveStatus.ISSUED && directive.getStatus() != DirectiveStatus.IN_PROGRESS) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_DIRECTIVE_TRANSITION",
                    "Kế hoạch hiện không ở trạng thái cho phép CLB phản hồi");
        }
        DirectiveClubAssignment assignment = assignmentRepository.findByDirective_IdAndClub_Id(directiveId, clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ASSIGNMENT_NOT_FOUND",
                        "CLB này không nằm trong danh sách phân công của kế hoạch"));
        if (assignment.getStatus() == DirectiveAssignmentStatus.EVALUATED
                || assignment.getStatus() == DirectiveAssignmentStatus.WITHDRAWN) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_DIRECTIVE_TRANSITION",
                    "Không thể thay đổi phản hồi sau khi kế hoạch đã nghiệm thu hoặc rút phân công");
        }

        DirectiveAssignmentStatus target = request.status();
        if (target != DirectiveAssignmentStatus.ACCEPTED
                && target != DirectiveAssignmentStatus.DECLINED
                && target != DirectiveAssignmentStatus.IN_PROGRESS) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DIRECTIVE_TRANSITION",
                    "CLB chỉ có thể chuyển sang Đã tiếp nhận, Đề xuất điều chỉnh hoặc Đang triển khai");
        }
        String note = trimToNull(request.clubNote());
        if (target == DirectiveAssignmentStatus.DECLINED && (note == null || note.length() < 10)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NOTE_REQUIRED",
                    "Vui lòng nhập lý do từ chối / đề xuất điều chỉnh tối thiểu 10 ký tự");
        }

        if (request.linkedEventId() != null) {
            Event linked = eventRepository.findWithRelationsById(request.linkedEventId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "EVENT_NOT_FOUND", "Event not found"));
            if (!linked.getClub().getId().equals(clubId)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED",
                        "Sự kiện gắn vào kế hoạch phải thuộc đúng CLB được phân công");
            }
            if (linked.getStatus() == EventStatus.CANCELLED) {
                throw new ApiException(HttpStatus.CONFLICT, "INVALID_EVENT_STATUS_TRANSITION",
                        "Không thể gắn sự kiện đã hủy vào kế hoạch chỉ đạo");
            }
            assignment.setLinkedEvent(linked);
            linked.setDirective(directive);
            linked.setSourceType(directive.getSourceType());
            eventRepository.save(linked);
            if (target == DirectiveAssignmentStatus.ACCEPTED) {
                target = DirectiveAssignmentStatus.IN_PROGRESS;
            }
        }

        DirectiveAssignmentStatus prev = assignment.getStatus();
        assignment.setStatus(target);
        if (note != null) {
            assignment.setClubNote(note);
        }
        assignment.setRespondedBy(actor.id());
        assignment.setRespondedAt(OffsetDateTime.now(clock));
        assignment.setUpdatedBy(actor.id());
        assignmentRepository.saveAndFlush(assignment);

        List<DirectiveClubAssignment> all = assignmentRepository.findByDirective_IdOrderByCreatedAtAsc(directiveId);
        recomputeDirectiveStatus(directive, all);

        notifyDirectiveOwner(directive,
                "CLB " + assignment.getClub().getCode() + " phản hồi kế hoạch " + directive.getCode(),
                "Trạng thái: " + target.name() + (note != null ? " — " + note : ""),
                "DIRECTIVE_RESP:" + assignment.getId() + ":" + target.name());
        auditService.record(actor.id(), AuditAction.DIRECTIVE_ASSIGNMENT_RESPONDED, directiveId, clubId,
                Map.of("status", prev.name()),
                Map.of("status", target.name(), "clubId", clubId.toString()));
        return toResponse(directive, all);
    }

    @Override
    @Transactional
    public DirectiveResponse submitReport(Actor actor, UUID directiveId, UUID clubId, SubmitDirectiveReportRequest request) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        authorizationService.require(actor, DirectiveConstants.PERMISSION_RESPOND, clubId, null);
        YouthUnionDirective directive = directiveRepository.findWithRelationsById(directiveId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DIRECTIVE_NOT_FOUND", "Directive not found"));
        DirectiveClubAssignment assignment = assignmentRepository.findByDirective_IdAndClub_Id(directiveId, clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ASSIGNMENT_NOT_FOUND", "Assignment not found"));
        if (assignment.getStatus() == DirectiveAssignmentStatus.EVALUATED) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_DIRECTIVE_TRANSITION",
                    "Báo cáo đã được Đoàn nghiệm thu, không thể chỉnh sửa thêm");
        }
        if (assignment.getStatus() == DirectiveAssignmentStatus.WITHDRAWN
                || assignment.getStatus() == DirectiveAssignmentStatus.DECLINED
                || directive.getStatus() == DirectiveStatus.CANCELLED) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_DIRECTIVE_TRANSITION",
                    "Phân công hiện không hợp lệ để nộp báo cáo");
        }

        String reportUrl = validateOptionalUrl(request.reportUrl());
        if (request.linkedEventId() != null) {
            Event linked = eventRepository.findWithRelationsById(request.linkedEventId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "EVENT_NOT_FOUND", "Event not found"));
            if (!linked.getClub().getId().equals(clubId)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Sự kiện phải thuộc CLB nộp báo cáo");
            }
            assignment.setLinkedEvent(linked);
            linked.setDirective(directive);
            linked.setSourceType(directive.getSourceType());
            eventRepository.save(linked);
        }

        DirectiveAssignmentStatus prev = assignment.getStatus();
        assignment.setReportSummary(request.reportSummary().strip());
        assignment.setReportUrl(reportUrl);
        assignment.setStatus(DirectiveAssignmentStatus.SUBMITTED);
        assignment.setSubmittedAt(OffsetDateTime.now(clock));
        assignment.setUpdatedBy(actor.id());
        assignmentRepository.saveAndFlush(assignment);

        List<DirectiveClubAssignment> all = assignmentRepository.findByDirective_IdOrderByCreatedAtAsc(directiveId);
        recomputeDirectiveStatus(directive, all);

        notifyDirectiveOwner(directive,
                "CLB " + assignment.getClub().getCode() + " đã nộp báo cáo " + directive.getCode(),
                "Vui lòng kiểm tra và nghiệm thu kết quả triển khai kế hoạch \"" + directive.getTitle() + "\".",
                "DIRECTIVE_SUBMIT:" + assignment.getId() + ":" + assignment.getSubmittedAt().toEpochSecond());
        auditService.record(actor.id(), AuditAction.DIRECTIVE_REPORT_SUBMITTED, directiveId, clubId,
                Map.of("status", prev.name()),
                Map.of("status", DirectiveAssignmentStatus.SUBMITTED.name()));
        return toResponse(directive, all);
    }

    @Override
    @Transactional
    public DirectiveResponse evaluateAssignment(Actor actor, UUID directiveId, UUID clubId, EvaluateDirectiveRequest request) {
        YouthUnionDirective directive = directiveRepository.findWithRelationsById(directiveId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DIRECTIVE_NOT_FOUND", "Directive not found"));
        UUID deptId = directive.getOwnerDepartment() == null ? null : directive.getOwnerDepartment().getId();
        youthUnionAuth.requireYouthUnionPermission(actor, DirectiveConstants.PERMISSION_EVALUATE, deptId);

        DirectiveClubAssignment assignment = assignmentRepository.findByDirective_IdAndClub_Id(directiveId, clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ASSIGNMENT_NOT_FOUND", "Assignment not found"));
        if (assignment.getStatus() != DirectiveAssignmentStatus.SUBMITTED) {
            throw new ApiException(HttpStatus.CONFLICT, "INVALID_DIRECTIVE_TRANSITION",
                    "Chỉ có thể nghiệm thu khi CLB đã nộp báo cáo hoàn thành");
        }

        String note = trimToNull(request.evaluationNote());
        if (Boolean.TRUE.equals(request.approved())) {
            if (request.rating() == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "RATING_REQUIRED",
                        "Vui lòng chọn mức xếp loại khi nghiệm thu kế hoạch");
            }
            assignment.setStatus(DirectiveAssignmentStatus.EVALUATED);
            assignment.setEvaluationRating(request.rating());
            assignment.setEvaluationScore(request.score());
            assignment.setEvaluationNote(note);
            assignment.setEvaluatedBy(actor.id());
            assignment.setEvaluatedAt(OffsetDateTime.now(clock));
        } else {
            if (note == null || note.length() < 10) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "NOTE_REQUIRED",
                        "Vui lòng ghi rõ nội dung cần CLB bổ sung (tối thiểu 10 ký tự)");
            }
            assignment.setStatus(DirectiveAssignmentStatus.IN_PROGRESS);
            assignment.setEvaluationNote(note);
        }
        assignment.setUpdatedBy(actor.id());
        assignmentRepository.saveAndFlush(assignment);

        List<DirectiveClubAssignment> all = assignmentRepository.findByDirective_IdOrderByCreatedAtAsc(directiveId);
        recomputeDirectiveStatus(directive, all);

        notifyAssignedClubs(directive, List.of(assignment),
                Boolean.TRUE.equals(request.approved())
                        ? "Đoàn đã nghiệm thu báo cáo " + directive.getCode() + " (" + request.rating().name() + ")"
                        : "Đoàn yêu cầu bổ sung báo cáo " + directive.getCode() + ": " + note);
        auditService.record(actor.id(), AuditAction.DIRECTIVE_ASSIGNMENT_EVALUATED, directiveId, clubId,
                Map.of("status", DirectiveAssignmentStatus.SUBMITTED.name()),
                Map.of("status", assignment.getStatus().name(),
                        "rating", assignment.getEvaluationRating() == null ? "" : assignment.getEvaluationRating().name()));
        return toResponse(directive, all);
    }

    @Override
    @Transactional(readOnly = true)
    public DirectiveSummaryReportResponse getSummaryReport(Actor actor, EventSourceType sourceType, String academicTerm) {
        youthUnionAuth.requireYouthUnionPermission(actor, DirectiveConstants.PERMISSION_VIEW, null);
        String term = AcademicTermUtil.normalizeAndValidate(academicTerm);
        List<YouthUnionDirective> directives = directiveRepository.findForReport(sourceType, term);
        List<UUID> dirIds = directives.stream().map(YouthUnionDirective::getId).toList();
        List<DirectiveClubAssignment> allAssigns = dirIds.isEmpty()
                ? List.of()
                : assignmentRepository.findByDirective_IdIn(dirIds);
        Map<UUID, List<DirectiveClubAssignment>> byDirective = allAssigns.stream()
                .collect(Collectors.groupingBy(a -> a.getDirective().getId()));

        OffsetDateTime now = OffsetDateTime.now(clock);
        long vjuCount = directives.stream().filter(d -> d.getSourceType() == EventSourceType.VJU_ANNUAL).count();
        long vnuCount = directives.stream().filter(d -> d.getSourceType() == EventSourceType.VNU_DIRECTIVE).count();

        Map<UUID, Long> coHostCounts = loadAcceptedCoHostCounts(term);

        // Exclude DOANVJU from 12-club ranking table
        Map<UUID, ClubScoreAcc> accByClub = new LinkedHashMap<>();
        long totalAssigns = 0;
        long completedAssigns = 0;
        long overdueAssigns = 0;
        for (DirectiveClubAssignment a : allAssigns) {
            if (a.getStatus() == DirectiveAssignmentStatus.WITHDRAWN) {
                continue;
            }
            totalAssigns++;
            YouthUnionDirective d = a.getDirective();
            boolean isEval = a.getStatus() == DirectiveAssignmentStatus.EVALUATED;
            if (isEval) {
                completedAssigns++;
            } else if (d.getDueAt() != null && d.getDueAt().isBefore(now)) {
                overdueAssigns++;
            }
            if (youthUnionAuth.isYouthUnionClub(a.getClub())) {
                continue;
            }
            ClubScoreAcc acc = accByClub.computeIfAbsent(a.getClub().getId(),
                    id -> new ClubScoreAcc(a.getClub().getId(), a.getClub().getCode(), a.getClub().getName()));
            acc.totalAssigned++;
            if (isEval) {
                acc.evaluatedCount++;
                if (a.getSubmittedAt() != null && d.getDueAt() != null && !a.getSubmittedAt().isAfter(d.getDueAt())) {
                    acc.onTimeCount++;
                }
                if (a.getEvaluationScore() != null) {
                    acc.scoreSum += a.getEvaluationScore();
                    acc.scoreCount++;
                }
            } else if (d.getDueAt() != null && d.getDueAt().isBefore(now)) {
                acc.overdueOpenCount++;
            }
        }

        List<DirectiveClubScoreRow> rankings = accByClub.values().stream()
                .map(acc -> new DirectiveClubScoreRow(
                        acc.clubId,
                        acc.clubCode,
                        acc.clubName,
                        acc.totalAssigned,
                        acc.evaluatedCount,
                        acc.onTimeCount,
                        acc.overdueOpenCount,
                        coHostCounts.getOrDefault(acc.clubId, 0L),
                        acc.scoreCount == 0 ? null : Math.round((acc.scoreSum * 10.0) / acc.scoreCount) / 10.0
                ))
                .sorted(Comparator.comparingLong(DirectiveClubScoreRow::evaluatedCount).reversed()
                        .thenComparing(r -> r.averageScore() == null ? -1.0 : r.averageScore(), Comparator.reverseOrder())
                        .thenComparing(DirectiveClubScoreRow::clubCode))
                .toList();

        List<DirectiveResponse> responses = directives.stream()
                .map(d -> toResponse(d, byDirective.getOrDefault(d.getId(), List.of())))
                .toList();

        return new DirectiveSummaryReportResponse(
                sourceType == null ? "ALL" : sourceType.name(),
                term,
                directives.size(),
                vjuCount,
                vnuCount,
                totalAssigns,
                completedAssigns,
                overdueAssigns,
                rankings,
                responses
        );
    }

    @Override
    @Transactional
    public void handleLinkedEventCancelledOrDeleted(UUID eventId) {
        if (eventId == null) {
            return;
        }
        List<DirectiveClubAssignment> linked = assignmentRepository.findByLinkedEvent_Id(eventId);
        for (DirectiveClubAssignment a : linked) {
            if (a.getStatus() == DirectiveAssignmentStatus.EVALUATED || a.getStatus() == DirectiveAssignmentStatus.WITHDRAWN) {
                continue;
            }
            a.setLinkedEvent(null);
            if (a.getStatus() == DirectiveAssignmentStatus.IN_PROGRESS) {
                a.setStatus(DirectiveAssignmentStatus.ACCEPTED);
            }
            String existingNote = a.getClubNote() == null ? "" : a.getClubNote() + " | ";
            String warn = existingNote + "[Cảnh báo] Sự kiện thực thi liên kết đã bị hủy/xóa — cần gắn sự kiện thay thế.";
            a.setClubNote(warn.length() > 1000 ? warn.substring(0, 1000) : warn);
            assignmentRepository.save(a);

            YouthUnionDirective d = a.getDirective();
            notifyDirectiveOwner(d,
                    "Cảnh báo: Sự kiện thực thi kế hoạch " + d.getCode() + " bị hủy",
                    "CLB " + a.getClub().getName() + " vừa hủy/xóa sự kiện gắn với kế hoạch \"" + d.getTitle() + "\".",
                    "DIRECTIVE_LINKED_EVT_CANCEL:" + a.getId() + ":" + eventId);
        }
    }

    private void recomputeDirectiveStatus(YouthUnionDirective directive, List<DirectiveClubAssignment> assigns) {
        if (directive.getStatus() == DirectiveStatus.DRAFT || directive.getStatus() == DirectiveStatus.CANCELLED) {
            return;
        }
        List<DirectiveClubAssignment> active = assigns.stream()
                .filter(a -> a.getStatus() != DirectiveAssignmentStatus.WITHDRAWN)
                .toList();
        if (active.isEmpty()) {
            return;
        }
        boolean allEvaluated = active.stream().allMatch(a -> a.getStatus() == DirectiveAssignmentStatus.EVALUATED);
        boolean anyWorking = active.stream().anyMatch(a ->
                a.getStatus() == DirectiveAssignmentStatus.ACCEPTED
                        || a.getStatus() == DirectiveAssignmentStatus.IN_PROGRESS
                        || a.getStatus() == DirectiveAssignmentStatus.SUBMITTED
                        || a.getStatus() == DirectiveAssignmentStatus.EVALUATED);
        DirectiveStatus next = allEvaluated
                ? DirectiveStatus.COMPLETED
                : (anyWorking ? DirectiveStatus.IN_PROGRESS : DirectiveStatus.ISSUED);
        if (directive.getStatus() != next) {
            directive.setStatus(next);
            directiveRepository.save(directive);
        }
    }

    private Department resolveOwnerDepartment(UUID departmentId) {
        if (departmentId == null) {
            return null;
        }
        Department dept = departmentRepository.findById(departmentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DEPARTMENT_NOT_FOUND", "Department not found"));
        if (!youthUnionAuth.isYouthUnionClub(dept.getClub())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_OWNER_DEPARTMENT",
                    "Ban phụ trách kế hoạch chỉ đạo phải thuộc Đoàn Thanh niên VJU");
        }
        return dept;
    }

    private Event resolveCampaignEvent(UUID campaignEventId) {
        if (campaignEventId == null) {
            return null;
        }
        Event ev = eventRepository.findWithRelationsById(campaignEventId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "EVENT_NOT_FOUND", "Campaign event not found"));
        if (ev.getStatus() == EventStatus.CANCELLED) {
            throw new ApiException(HttpStatus.CONFLICT, "PARENT_EVENT_CANCELLED",
                    "Không thể gắn kế hoạch vào chiến dịch đã hủy");
        }
        return ev;
    }

    private Document resolveAttachmentDocument(UUID docId) {
        if (docId == null) {
            return null;
        }
        return documentRepository.findById(docId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DOCUMENT_NOT_FOUND", "Document not found"));
    }

    private List<Club> resolveTargetClubs(List<UUID> rawIds) {
        if (rawIds == null || rawIds.isEmpty()) {
            return List.of();
        }
        Set<UUID> uniqueIds = new LinkedHashSet<>();
        for (UUID id : rawIds) {
            if (id != null) {
                uniqueIds.add(id);
            }
        }
        List<Club> clubs = clubRepository.findAllById(uniqueIds);
        if (clubs.size() != uniqueIds.size()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "CLUB_NOT_FOUND", "Một hoặc nhiều CLB được giao không tồn tại");
        }
        for (Club club : clubs) {
            if (club.getStatus() != ClubStatus.ACTIVE) {
                throw new ApiException(HttpStatus.CONFLICT, "CLUB_INACTIVE",
                        "Không thể giao kế hoạch cho CLB đang ngừng hoạt động: " + club.getName());
            }
            if (youthUnionAuth.isYouthUnionClub(club)) {
                throw new ApiException(HttpStatus.CONFLICT, "INVALID_TARGET_CLUB",
                        "Không thể giao kế hoạch cấp dưới cho chính đơn vị Đoàn Thanh niên (DOANVJU)");
            }
        }
        return clubs;
    }

    private Map<UUID, Long> loadAcceptedCoHostCounts(String academicTerm) {
        StringBuilder sql = new StringBuilder("""
                SELECT ch.club_id, COUNT(DISTINCT ch.event_id)
                FROM event_co_hosts ch
                JOIN events e ON e.id = ch.event_id
                WHERE ch.status = 'ACCEPTED'
                  AND e.status <> 'CANCELLED'
                """);
        if (academicTerm != null) {
            sql.append(" AND LOWER(e.academic_term) = LOWER(:term)");
        }
        sql.append(" GROUP BY ch.club_id");
        var q = entityManager.createNativeQuery(sql.toString());
        if (academicTerm != null) {
            q.setParameter("term", academicTerm);
        }
        @SuppressWarnings("unchecked")
        List<Object[]> rows = q.getResultList();
        Map<UUID, Long> result = new HashMap<>();
        for (Object[] r : rows) {
            UUID cid = r[0] instanceof UUID u ? u : UUID.fromString(r[0].toString());
            result.put(cid, ((Number) r[1]).longValue());
        }
        return result;
    }

    private void notifyAssignedClubs(YouthUnionDirective directive, List<DirectiveClubAssignment> assigns, String title) {
        long ts = OffsetDateTime.now(clock).toEpochSecond();
        for (DirectiveClubAssignment a : assigns) {
            List<UUID> memberIds = membershipRepository.findActiveUserIdsByClubId(a.getClub().getId());
            for (UUID uid : memberIds) {
                if (authorizationService.hasPermission(new Actor(uid), DirectiveConstants.PERMISSION_RESPOND, a.getClub().getId(), null)) {
                    notificationService.create(
                            uid,
                            title,
                            "Mã kế hoạch: " + directive.getCode() + " — " + directive.getTitle(),
                            "DIRECTIVE",
                            directive.getId(),
                            "DIRECTIVE_CLUB:" + directive.getId() + ":" + a.getClub().getId() + ":" + ts
                    );
                }
            }
        }
    }

    private void notifyDirectiveOwner(YouthUnionDirective directive, String title, String body, String dedupKey) {
        if (directive.getOwnerUser() != null) {
            notificationService.create(directive.getOwnerUser().getId(), title, body, "DIRECTIVE", directive.getId(), dedupKey);
        }
    }

    private String generateDirectiveCode(EventSourceType sourceType, OffsetDateTime now) {
        String prefix = sourceType == EventSourceType.VNU_DIRECTIVE ? "CV-VNU" : "KH-VJU";
        String suffix = UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT);
        return prefix + "-" + now.getYear() + "-" + suffix;
    }

    private static String trimToNull(String raw) {
        if (raw == null) return null;
        String s = raw.strip();
        return s.isEmpty() ? null : s;
    }

    private static String validateOptionalUrl(String raw) {
        String s = trimToNull(raw);
        if (s == null) return null;
        if (s.startsWith("/")) return s;
        try {
            URI uri = URI.create(s);
            String scheme = uri.getScheme();
            if (scheme == null || (!"https".equalsIgnoreCase(scheme) && !"http".equalsIgnoreCase(scheme))) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_REPORT_URL",
                        "Đường dẫn minh chứng phải bắt đầu bằng https:// hoặc /");
            }
            return s;
        } catch (IllegalArgumentException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_REPORT_URL", "Đường dẫn minh chứng không hợp lệ");
        }
    }

    private DirectiveResponse toResponse(YouthUnionDirective d, List<DirectiveClubAssignment> assigns) {
        List<DirectiveAssignmentResponse> assignDtos = assigns.stream()
                .map(a -> new DirectiveAssignmentResponse(
                        a.getId(),
                        d.getId(),
                        a.getClub().getId(),
                        a.getClub().getCode(),
                        a.getClub().getName(),
                        a.getStatus(),
                        a.getLinkedEvent() == null ? null : a.getLinkedEvent().getId(),
                        a.getLinkedEvent() == null ? null : a.getLinkedEvent().getTitle(),
                        a.getLinkedEvent() == null ? null : a.getLinkedEvent().getStatus().name(),
                        a.getClubNote(),
                        a.getReportSummary(),
                        a.getReportUrl(),
                        a.getEvaluationRating(),
                        a.getEvaluationScore(),
                        a.getEvaluationNote(),
                        a.getRespondedBy(),
                        a.getRespondedAt(),
                        a.getSubmittedAt(),
                        a.getEvaluatedBy(),
                        a.getEvaluatedAt()
                ))
                .toList();
        return new DirectiveResponse(
                d.getId(),
                d.getCode(),
                d.getTitle(),
                d.getDescription(),
                d.getSourceType(),
                d.getExternalRefNo(),
                d.getOwnerDepartment() == null ? null : d.getOwnerDepartment().getId(),
                d.getOwnerDepartment() == null ? null : d.getOwnerDepartment().getName(),
                d.getOwnerUser().getId(),
                d.getOwnerUser().getFullName(),
                d.getCampaignEvent() == null ? null : d.getCampaignEvent().getId(),
                d.getCampaignEvent() == null ? null : d.getCampaignEvent().getTitle(),
                d.getAttachmentDocument() == null ? null : d.getAttachmentDocument().getId(),
                d.getAttachmentDocument() == null ? null : d.getAttachmentDocument().getName(),
                d.getAcademicTerm(),
                d.getDueAt(),
                d.getStatus(),
                d.getReminderSentAt(),
                d.getCreatedAt(),
                d.getUpdatedAt(),
                assignDtos
        );
    }

    private static final class ClubScoreAcc {
        final UUID clubId;
        final String clubCode;
        final String clubName;
        long totalAssigned;
        long evaluatedCount;
        long onTimeCount;
        long overdueOpenCount;
        long scoreSum;
        long scoreCount;

        ClubScoreAcc(UUID clubId, String clubCode, String clubName) {
            this.clubId = clubId;
            this.clubCode = clubCode;
            this.clubName = clubName;
        }
    }
}
