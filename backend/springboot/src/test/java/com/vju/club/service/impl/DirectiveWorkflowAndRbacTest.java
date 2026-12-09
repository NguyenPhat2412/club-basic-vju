package com.vju.club.service.impl;

import com.vju.club.common.DirectiveConstants;
import com.vju.club.dto.DirectiveDtos.*;
import com.vju.club.entity.*;
import com.vju.club.enums.*;
import com.vju.club.error.ApiException;
import com.vju.club.repository.*;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.security.YouthUnionAuthorizationSupport;
import com.vju.club.service.AuditService;
import com.vju.club.service.NotificationService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DirectiveWorkflowAndRbacTest {
    private static final Clock FIXED_CLOCK = Clock.fixed(Instant.parse("2026-12-09T10:00:00Z"), ZoneOffset.UTC);

    @Mock private YouthUnionDirectiveRepository directiveRepository;
    @Mock private DirectiveClubAssignmentRepository assignmentRepository;
    @Mock private ClubRepository clubRepository;
    @Mock private DepartmentRepository departmentRepository;
    @Mock private UserRepository userRepository;
    @Mock private EventRepository eventRepository;
    @Mock private DocumentRepository documentRepository;
    @Mock private MembershipRepository membershipRepository;
    @Mock private PermissionAuthorizationService authorizationService;
    @Mock private YouthUnionAuthorizationSupport youthUnionAuth;
    @Mock private NotificationService notificationService;
    @Mock private AuditService auditService;
    @Mock private EntityManager entityManager;

    private DirectiveServiceImpl service;

    private Club dtnClub;
    private Club bigHeart;
    private Club vacClub;
    private Club inactiveClub;
    private User yuOfficer;
    private Actor yuActor;
    private Actor clubActor;

    @BeforeEach
    void setUp() {
        service = new DirectiveServiceImpl(
                directiveRepository, assignmentRepository, clubRepository, departmentRepository,
                userRepository, eventRepository, documentRepository, membershipRepository,
                authorizationService, youthUnionAuth, notificationService, auditService,
                entityManager, FIXED_CLOCK
        );

        dtnClub = club("DOANVJU", "Đoàn Thanh niên VJU", ClubStatus.ACTIVE);
        bigHeart = club("BIGHEART", "CLB BigHeart", ClubStatus.ACTIVE);
        vacClub = club("VAC", "CLB VAC", ClubStatus.ACTIVE);
        inactiveClub = club("OLDCLUB", "CLB Cũ", ClubStatus.INACTIVE);

        yuOfficer = new User();
        yuOfficer.setId(UUID.randomUUID());
        yuOfficer.setFullName("Ủy viên BCH Đoàn");
        yuActor = new Actor(yuOfficer.getId());
        clubActor = new Actor(UUID.randomUUID());
    }

    private Club club(String code, String name, ClubStatus status) {
        Club c = new Club();
        c.setId(UUID.randomUUID());
        c.setCode(code);
        c.setName(name);
        c.setStatus(status);
        return c;
    }

    private YouthUnionDirective directive(DirectiveStatus status, EventSourceType sourceType) {
        YouthUnionDirective d = new YouthUnionDirective();
        d.setId(UUID.randomUUID());
        d.setCode("CV-VNU-2026-ABC123");
        d.setTitle("Triển khai chiến dịch Mùa Đông Ấm");
        d.setSourceType(sourceType);
        d.setOwnerUser(yuOfficer);
        d.setDueAt(OffsetDateTime.now(FIXED_CLOCK).plusDays(7));
        d.setStatus(status);
        return d;
    }

    // Edge Case #1: Regular club president blocked from creating Youth Union directive
    @Test
    void regularClubOfficerCannotCreateDirective_throws403() {
        doThrow(new ApiException(HttpStatus.FORBIDDEN, "YOUTH_UNION_SCOPE_REQUIRED", "Forbidden"))
                .when(youthUnionAuth).requireYouthUnionPermission(clubActor, DirectiveConstants.PERMISSION_CREATE, null);

        CreateDirectiveRequest req = new CreateDirectiveRequest(
                "Kế hoạch thử", "Mô tả", EventSourceType.VNU_DIRECTIVE, "CV-01",
                null, null, null, "2026-2027-HK1", OffsetDateTime.now(FIXED_CLOCK).plusDays(5),
                List.of(bigHeart.getId()), true
        );
        ApiException ex = assertThrows(ApiException.class, () -> service.create(clubActor, req));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        assertEquals("YOUTH_UNION_SCOPE_REQUIRED", ex.getCode());
    }

    // Edge Case #7: Past dueAt rejected (400) & issuing without clubs rejected (400)
    @Test
    void createDirectiveRejectsPastDueDateAndEmptyClubsOnIssue() {
        CreateDirectiveRequest pastDue = new CreateDirectiveRequest(
                "Quá hạn", null, EventSourceType.VJU_ANNUAL, null, null, null, null,
                null, OffsetDateTime.now(FIXED_CLOCK).minusHours(1), List.of(bigHeart.getId()), false
        );
        ApiException ex1 = assertThrows(ApiException.class, () -> service.create(yuActor, pastDue));
        assertEquals(HttpStatus.BAD_REQUEST, ex1.getStatus());
        assertEquals("INVALID_DUE_DATE", ex1.getCode());

        when(userRepository.findById(yuActor.id())).thenReturn(Optional.of(yuOfficer));
        CreateDirectiveRequest noClubs = new CreateDirectiveRequest(
                "Không có CLB", null, EventSourceType.VNU_DIRECTIVE, "CV-02", null, null, null,
                null, OffsetDateTime.now(FIXED_CLOCK).plusDays(3), List.of(), true
        );
        ApiException ex2 = assertThrows(ApiException.class, () -> service.create(yuActor, noClubs));
        assertEquals(HttpStatus.BAD_REQUEST, ex2.getStatus());
        assertEquals("DIRECTIVE_REQUIRES_AT_LEAST_ONE_CLUB", ex2.getCode());
    }

    // Edge Case #5 & #13: Reject assigning DOANVJU itself or INACTIVE club
    @Test
    void createDirectiveRejectsDoanVjuOrInactiveClub() {
        when(userRepository.findById(yuActor.id())).thenReturn(Optional.of(yuOfficer));
        when(clubRepository.findAllById(any())).thenReturn(List.of(dtnClub));
        when(youthUnionAuth.isYouthUnionClub(dtnClub)).thenReturn(true);

        CreateDirectiveRequest selfTarget = new CreateDirectiveRequest(
                "Giao nhầm Đoàn", null, EventSourceType.VJU_ANNUAL, null, null, null, null,
                null, OffsetDateTime.now(FIXED_CLOCK).plusDays(5), List.of(dtnClub.getId()), false
        );
        ApiException ex1 = assertThrows(ApiException.class, () -> service.create(yuActor, selfTarget));
        assertEquals(HttpStatus.CONFLICT, ex1.getStatus());
        assertEquals("INVALID_TARGET_CLUB", ex1.getCode());

        when(clubRepository.findAllById(any())).thenReturn(List.of(inactiveClub));
        CreateDirectiveRequest inactiveTarget = new CreateDirectiveRequest(
                "Giao CLB đóng", null, EventSourceType.VJU_ANNUAL, null, null, null, null,
                null, OffsetDateTime.now(FIXED_CLOCK).plusDays(5), List.of(inactiveClub.getId()), false
        );
        ApiException ex2 = assertThrows(ApiException.class, () -> service.create(yuActor, inactiveTarget));
        assertEquals(HttpStatus.CONFLICT, ex2.getStatus());
        assertEquals("CLUB_INACTIVE", ex2.getCode());
    }

    // Edge Case #2 & #8: Cross-club respond forbidden (403) & decline requires >=10 chars note (400)
    @Test
    void respondAssignmentEnforcesClubScopeAndDeclineReason() {
        YouthUnionDirective d = directive(DirectiveStatus.ISSUED, EventSourceType.VNU_DIRECTIVE);
        doThrow(new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Forbidden"))
                .when(authorizationService).require(clubActor, DirectiveConstants.PERMISSION_RESPOND, vacClub.getId(), null);

        ApiException crossClub = assertThrows(ApiException.class, () ->
                service.respondAssignment(clubActor, d.getId(), vacClub.getId(),
                        new RespondDirectiveRequest(DirectiveAssignmentStatus.ACCEPTED, null, null)));
        assertEquals(HttpStatus.FORBIDDEN, crossClub.getStatus());

        DirectiveClubAssignment a = new DirectiveClubAssignment();
        a.setId(UUID.randomUUID());
        a.setDirective(d);
        a.setClub(bigHeart);
        a.setStatus(DirectiveAssignmentStatus.ASSIGNED);

        when(directiveRepository.findWithRelationsById(d.getId())).thenReturn(Optional.of(d));
        when(assignmentRepository.findByDirective_IdAndClub_Id(d.getId(), bigHeart.getId())).thenReturn(Optional.of(a));

        ApiException shortReason = assertThrows(ApiException.class, () ->
                service.respondAssignment(clubActor, d.getId(), bigHeart.getId(),
                        new RespondDirectiveRequest(DirectiveAssignmentStatus.DECLINED, "Bận", null)));
        assertEquals(HttpStatus.BAD_REQUEST, shortReason.getStatus());
        assertEquals("NOTE_REQUIRED", shortReason.getCode());
    }

    // Edge Case #9: Evaluate rejected before SUBMITTED; editing report rejected after EVALUATED; happy path completes directive
    @Test
    void evaluationStateMachineAndDirectiveAutoCompletion() {
        YouthUnionDirective d = directive(DirectiveStatus.IN_PROGRESS, EventSourceType.VJU_ANNUAL);
        DirectiveClubAssignment a = new DirectiveClubAssignment();
        a.setId(UUID.randomUUID());
        a.setDirective(d);
        a.setClub(bigHeart);
        a.setStatus(DirectiveAssignmentStatus.ACCEPTED);

        when(directiveRepository.findWithRelationsById(d.getId())).thenReturn(Optional.of(d));
        when(assignmentRepository.findByDirective_IdAndClub_Id(d.getId(), bigHeart.getId())).thenReturn(Optional.of(a));

        // Cannot evaluate before SUBMITTED
        ApiException premature = assertThrows(ApiException.class, () ->
                service.evaluateAssignment(yuActor, d.getId(), bigHeart.getId(),
                        new EvaluateDirectiveRequest(true, DirectiveEvaluationRating.EXCELLENT, (short) 95, "Tốt")));
        assertEquals(HttpStatus.CONFLICT, premature.getStatus());
        assertEquals("INVALID_DIRECTIVE_TRANSITION", premature.getCode());

        // Now submit report -> SUBMITTED -> evaluate -> EVALUATED -> directive auto-COMPLETED
        a.setStatus(DirectiveAssignmentStatus.SUBMITTED);
        when(assignmentRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));
        when(assignmentRepository.findByDirective_IdOrderByCreatedAtAsc(d.getId())).thenReturn(List.of(a));
        when(membershipRepository.findActiveUserIdsByClubId(bigHeart.getId())).thenReturn(List.of());

        DirectiveResponse evaluated = service.evaluateAssignment(yuActor, d.getId(), bigHeart.getId(),
                new EvaluateDirectiveRequest(true, DirectiveEvaluationRating.EXCELLENT, (short) 96, "Hoàn thành xuất sắc"));
        assertEquals(DirectiveStatus.COMPLETED, evaluated.status());
        assertEquals(DirectiveAssignmentStatus.EVALUATED, evaluated.assignments().getFirst().status());

        // Edge Case #9b: Cannot submit report again after EVALUATED
        ApiException locked = assertThrows(ApiException.class, () ->
                service.submitReport(clubActor, d.getId(), bigHeart.getId(),
                        new SubmitDirectiveReportRequest("Sửa lại báo cáo", null, null)));
        assertEquals(HttpStatus.CONFLICT, locked.getStatus());
    }

    // Edge Case #10: Linked event cancelled rolls assignment back IN_PROGRESS -> ACCEPTED and notifies owner
    @Test
    void linkedEventCancellationRevertsInProgressAssignmentAndNotifiesOwner() {
        YouthUnionDirective d = directive(DirectiveStatus.IN_PROGRESS, EventSourceType.VJU_ANNUAL);
        UUID evtId = UUID.randomUUID();
        Event linked = new Event();
        linked.setId(evtId);

        DirectiveClubAssignment a = new DirectiveClubAssignment();
        a.setId(UUID.randomUUID());
        a.setDirective(d);
        a.setClub(bigHeart);
        a.setLinkedEvent(linked);
        a.setStatus(DirectiveAssignmentStatus.IN_PROGRESS);

        when(assignmentRepository.findByLinkedEvent_Id(evtId)).thenReturn(List.of(a));

        service.handleLinkedEventCancelledOrDeleted(evtId);

        assertNull(a.getLinkedEvent());
        assertEquals(DirectiveAssignmentStatus.ACCEPTED, a.getStatus());
        assertTrue(a.getClubNote().contains("Cảnh báo"));
        verify(notificationService).create(eq(yuOfficer.getId()), contains("bị hủy"), anyString(), eq("DIRECTIVE"), eq(d.getId()), anyString());
    }

    // Edge Case #11: Cancelling directive withdraws open assignments without deleting events
    @Test
    void cancelDirectiveWithdrawsNonEvaluatedAssignments() {
        YouthUnionDirective d = directive(DirectiveStatus.IN_PROGRESS, EventSourceType.VNU_DIRECTIVE);
        DirectiveClubAssignment openAssign = new DirectiveClubAssignment();
        openAssign.setId(UUID.randomUUID());
        openAssign.setDirective(d);
        openAssign.setClub(bigHeart);
        openAssign.setStatus(DirectiveAssignmentStatus.IN_PROGRESS);

        DirectiveClubAssignment doneAssign = new DirectiveClubAssignment();
        doneAssign.setId(UUID.randomUUID());
        doneAssign.setDirective(d);
        doneAssign.setClub(vacClub);
        doneAssign.setStatus(DirectiveAssignmentStatus.EVALUATED);

        when(directiveRepository.findWithRelationsById(d.getId())).thenReturn(Optional.of(d));
        when(assignmentRepository.findByDirective_IdOrderByCreatedAtAsc(d.getId())).thenReturn(List.of(openAssign, doneAssign));
        when(membershipRepository.findActiveUserIdsByClubId(any())).thenReturn(List.of());

        DirectiveResponse res = service.cancel(yuActor, d.getId(), new CancelDirectiveRequest("Hoãn lịch từ VNU"));
        assertEquals(DirectiveStatus.CANCELLED, res.status());
        assertEquals(DirectiveAssignmentStatus.WITHDRAWN, openAssign.getStatus());
        assertEquals(DirectiveAssignmentStatus.EVALUATED, doneAssign.getStatus());
    }

    // Edge Case #6 & #16: Duplicate assignment rejected (409), owner reassignment audited (DIRECTIVE_REASSIGNED)
    @Test
    void updateRejectsDuplicateClubAndAuditsOwnerReassignment() {
        YouthUnionDirective d = directive(DirectiveStatus.ISSUED, EventSourceType.VJU_ANNUAL);
        DirectiveClubAssignment existing = new DirectiveClubAssignment();
        existing.setId(UUID.randomUUID());
        existing.setDirective(d);
        existing.setClub(bigHeart);
        existing.setStatus(DirectiveAssignmentStatus.ACCEPTED);

        when(directiveRepository.findWithRelationsById(d.getId())).thenReturn(Optional.of(d));
        when(clubRepository.findAllById(any())).thenReturn(List.of(bigHeart));
        when(assignmentRepository.findByDirective_IdAndClub_Id(d.getId(), bigHeart.getId())).thenReturn(Optional.of(existing));

        UpdateDirectiveRequest dupReq = new UpdateDirectiveRequest(
                null, null, null, null, null, null, null, null, null, null, List.of(bigHeart.getId()), null
        );
        ApiException dupEx = assertThrows(ApiException.class, () -> service.update(yuActor, d.getId(), dupReq));
        assertEquals(HttpStatus.CONFLICT, dupEx.getStatus());
        assertEquals("ALREADY_ASSIGNED", dupEx.getCode());

        // Edge Case #16: Reassign ownerUserId
        User newOwner = new User();
        newOwner.setId(UUID.randomUUID());
        newOwner.setFullName("Ủy viên BCH mới");
        when(userRepository.findById(newOwner.getId())).thenReturn(Optional.of(newOwner));
        when(assignmentRepository.findByDirective_IdOrderByCreatedAtAsc(d.getId())).thenReturn(List.of(existing));

        UpdateDirectiveRequest reassignReq = new UpdateDirectiveRequest(
                null, null, null, null, null, newOwner.getId(), null, null, null, null, null, null
        );
        DirectiveResponse updated = service.update(yuActor, d.getId(), reassignReq);
        assertEquals(newOwner.getId(), updated.ownerUserId());
        verify(auditService).record(eq(yuActor.id()), eq(AuditAction.DIRECTIVE_REASSIGNED), eq(d.getId()), any(), any(), any());
    }

    // Flow D: Summary report splits VNU vs VJU and excludes DOANVJU from 12-club rankings
    @Test
    void summaryReportSplitsSourcesAndExcludesDoanVjuFromRankings() {
        YouthUnionDirective dVnu = directive(DirectiveStatus.COMPLETED, EventSourceType.VNU_DIRECTIVE);
        DirectiveClubAssignment a1 = new DirectiveClubAssignment();
        a1.setId(UUID.randomUUID());
        a1.setDirective(dVnu);
        a1.setClub(bigHeart);
        a1.setStatus(DirectiveAssignmentStatus.EVALUATED);
        a1.setEvaluationRating(DirectiveEvaluationRating.EXCELLENT);
        a1.setEvaluationScore((short) 95);
        a1.setSubmittedAt(dVnu.getDueAt().minusDays(1));

        when(directiveRepository.findForReport(EventSourceType.VNU_DIRECTIVE, "2026-1")).thenReturn(List.of(dVnu));
        when(assignmentRepository.findByDirective_IdIn(List.of(dVnu.getId()))).thenReturn(List.of(a1));
        Query q = mock(Query.class);
        when(entityManager.createNativeQuery(anyString())).thenReturn(q);
        when(q.setParameter(anyString(), any())).thenReturn(q);
        when(q.getResultList()).thenReturn(List.<Object[]>of(new Object[]{bigHeart.getId(), 2L}));

        DirectiveSummaryReportResponse report = service.getSummaryReport(yuActor, EventSourceType.VNU_DIRECTIVE, "2026-1");
        assertEquals(1, report.vnuDirectiveCount());
        assertEquals(0, report.vjuAnnualCount());
        assertEquals(1, report.clubRankings().size());
        assertEquals("BIGHEART", report.clubRankings().getFirst().clubCode());
        assertEquals(2L, report.clubRankings().getFirst().coHostCount());
        assertEquals(95.0, report.clubRankings().getFirst().averageScore());
    }
}
