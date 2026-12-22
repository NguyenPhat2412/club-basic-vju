package com.vju.club.service.impl;

import com.vju.club.common.CertificateConstants;
import com.vju.club.common.EventConstants;
import com.vju.club.dto.AttendanceImportDtos.AttendanceImportRow;
import com.vju.club.dto.AttendanceImportDtos.ImportAttendanceRequest;
import com.vju.club.dto.AttendanceImportDtos.ImportAttendanceResponse;
import com.vju.club.dto.EventApprovalDtos.ApproveEventRequest;
import com.vju.club.dto.EventApprovalDtos.RequestRevisionRequest;
import com.vju.club.dto.EventApprovalDtos.SubmitApprovalRequest;
import com.vju.club.dto.response.EventResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.Event;
import com.vju.club.entity.EventAttendance;
import com.vju.club.entity.User;
import com.vju.club.enums.AttendanceStatus;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.EventStatus;
import com.vju.club.error.ApiException;
import com.vju.club.mapper.EventMapper;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.EventAttendanceRepository;
import com.vju.club.repository.EventCertificateRepository;
import com.vju.club.repository.EventRegistrationRepository;
import com.vju.club.repository.EventRepository;
import com.vju.club.repository.MembershipRepository;
import com.vju.club.repository.UserRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.AuditService;
import com.vju.club.service.NotificationService;
import com.vju.club.service.OtpMailService;
import com.vju.club.service.SystemSettingsService;
import com.vju.club.storage.DocumentStorage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mapstruct.factory.Mappers;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EventApprovalAndCsvImportTest {
    private static final Clock FIXED_CLOCK = Clock.fixed(Instant.parse("2026-12-07T10:00:00Z"), ZoneOffset.UTC);

    @Mock private EventRepository eventRepository;
    @Mock private ClubRepository clubRepository;
    @Mock private MembershipRepository membershipRepository;
    @Mock private EventRegistrationRepository registrationRepository;
    @Mock private EventAttendanceRepository attendanceRepository;
    @Mock private EventCertificateRepository certificateRepository;
    @Mock private UserRepository userRepository;
    @Mock private PermissionAuthorizationService authorizationService;
    @Mock private NotificationService notificationService;
    @Mock private AuditService auditService;
    @Mock private SystemSettingsService systemSettingsService;
    @Mock private DocumentStorage documentStorage;
    @Mock private OtpMailService otpMailService;

    private final EventMapper eventMapper = Mappers.getMapper(EventMapper.class);

    private EventApprovalServiceImpl approvalService;
    private EventAttendanceCsvImportServiceImpl csvImportService;
    private EventCertificateServiceImpl certificateService;

    private Club club;
    private Club dtnClub;
    private Event draftEvent;

    @BeforeEach
    void setUp() {
        approvalService = new EventApprovalServiceImpl(
                eventRepository, clubRepository, membershipRepository,
                authorizationService, notificationService, auditService, eventMapper, FIXED_CLOCK
        );
        csvImportService = new EventAttendanceCsvImportServiceImpl(
                eventRepository, registrationRepository, attendanceRepository,
                membershipRepository, userRepository, authorizationService, auditService, systemSettingsService, FIXED_CLOCK
        );
        certificateService = new EventCertificateServiceImpl(
                eventRepository, attendanceRepository, registrationRepository, certificateRepository,
                membershipRepository, authorizationService, notificationService, auditService,
                documentStorage, otpMailService, FIXED_CLOCK, "http://localhost:8080"
        );
        ReflectionTestUtils.setField(certificateService, "clubRepository", clubRepository);

        club = new Club();
        club.setId(UUID.randomUUID());
        club.setCode("VJUA");
        club.setName("CLB Nghệ thuật VJU");

        dtnClub = new Club();
        dtnClub.setId(UUID.randomUUID());
        dtnClub.setCode("DOANVJU");
        dtnClub.setName("Đoàn Thanh niên VJU");

        draftEvent = new Event();
        draftEvent.setId(UUID.randomUUID());
        draftEvent.setClub(club);
        draftEvent.setTitle("Đêm nhạc Mùa Đông");
        draftEvent.setStatus(EventStatus.DRAFT);
        OffsetDateTime futureStart = OffsetDateTime.now().plusDays(10);
        draftEvent.setStartTime(futureStart);
        draftEvent.setEndTime(futureStart.plusHours(3));
        draftEvent.setRegistrationDeadline(futureStart.minusDays(1));
    }

    @Test
    void fullApprovalLifecycle_submit_revision_resubmit_approve_succeeds() {
        Actor clubLeader = new Actor(UUID.randomUUID());
        Actor dtnOfficer = new Actor(UUID.randomUUID());

        when(eventRepository.findWithRelationsById(draftEvent.getId())).thenReturn(Optional.of(draftEvent));
        when(eventRepository.saveAndFlush(any(Event.class))).thenAnswer(inv -> inv.getArgument(0));
        when(clubRepository.findByCodeIgnoreCase("DOANVJU")).thenReturn(Optional.of(dtnClub));
        when(membershipRepository.findActiveUserIdsByClubId(dtnClub.getId())).thenReturn(List.of(dtnOfficer.id()));
        when(authorizationService.hasPermission(clubLeader, EventConstants.PERMISSION_UPDATE, club.getId(), null)).thenReturn(true);
        when(authorizationService.hasPermission(dtnOfficer, EventConstants.PERMISSION_UPDATE, dtnClub.getId(), null)).thenReturn(true);

        EventResponse submitted = approvalService.submitForApproval(clubLeader, club.getId(), draftEvent.getId(),
                new SubmitApprovalRequest("Xin Đoàn duyệt tổ chức tại Hội trường A2"));
        assertEquals("PENDING_APPROVAL", submitted.status());
        assertNotNull(submitted.submittedForApprovalAt());

        EventResponse revised = approvalService.requestRevision(dtnOfficer, draftEvent.getId(),
                new RequestRevisionRequest("Bổ sung phương án an ninh & dự trù kinh phí"));
        assertEquals("REVISION_REQUESTED", revised.status());
        assertEquals("Bổ sung phương án an ninh & dự trù kinh phí", revised.approvalNote());

        EventResponse resubmitted = approvalService.submitForApproval(clubLeader, club.getId(), draftEvent.getId(),
                new SubmitApprovalRequest("Đã bổ sung đầy đủ"));
        assertEquals("PENDING_APPROVAL", resubmitted.status());

        EventResponse approved = approvalService.approve(dtnOfficer, draftEvent.getId(),
                new ApproveEventRequest("Đồng ý triển khai"));
        assertEquals("OPEN_REGISTRATION", approved.status());
        assertNotNull(approved.approvedAt());
        verify(auditService).record(eq(dtnOfficer.id()), eq(AuditAction.EVENT_REVISION_REQUESTED), eq(draftEvent.getId()), eq(club.getId()), any(), any());
        verify(auditService).record(eq(dtnOfficer.id()), eq(AuditAction.EVENT_APPROVED), eq(draftEvent.getId()), eq(club.getId()), any(), any());
    }

    @Test
    void approve_forbiddenForNonYouthUnionClubOfficer() {
        Actor regularClubOfficer = new Actor(UUID.randomUUID());
        when(clubRepository.findByCodeIgnoreCase("DOANVJU")).thenReturn(Optional.of(dtnClub));

        ApiException ex = assertThrows(ApiException.class,
                () -> approvalService.approve(regularClubOfficer, draftEvent.getId(), new ApproveEventRequest(null)));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }

    @Test
    void importAttendance_matchesStudentCodeAndEmail_andReportsMissingRows() {
        Actor officer = new Actor(UUID.randomUUID());
        User checker = new User();
        checker.setId(officer.id());
        checker.setEmail("officer@vju.club");

        User sv1 = new User();
        sv1.setId(UUID.randomUUID());
        sv1.setStudentCode("23110001");
        sv1.setEmail("sv1@vju.ac.vn");

        User sv2 = new User();
        sv2.setId(UUID.randomUUID());
        sv2.setStudentCode("23110002");
        sv2.setEmail("sv2@vju.ac.vn");

        draftEvent.setStatus(EventStatus.CLOSED_REGISTRATION);
        draftEvent.setStartTime(OffsetDateTime.parse("2026-12-06T12:00:00Z"));
        draftEvent.setEndTime(OffsetDateTime.parse("2026-12-06T15:00:00Z"));
        draftEvent.setRegistrationDeadline(OffsetDateTime.parse("2026-12-05T12:00:00Z"));
        when(eventRepository.lockById(draftEvent.getId())).thenReturn(Optional.of(draftEvent));
        when(eventRepository.findWithRelationsById(draftEvent.getId())).thenReturn(Optional.of(draftEvent));
        when(authorizationService.hasPermission(officer, EventConstants.PERMISSION_ATTENDANCE, club.getId(), null)).thenReturn(true);
        when(authorizationService.hasPermission(officer, EventConstants.PERMISSION_ATTENDANCE_EDIT, club.getId(), null)).thenReturn(false);
        when(userRepository.findById(officer.id())).thenReturn(Optional.of(checker));
        when(registrationRepository.findByEvent_Id(draftEvent.getId())).thenReturn(List.of());
        when(attendanceRepository.findByEvent_IdOrderByCheckedAtAsc(draftEvent.getId())).thenReturn(List.of());
        when(membershipRepository.findActiveUserIdsByClubId(club.getId())).thenReturn(List.of(sv1.getId()));
        when(userRepository.findByStudentCodeIgnoreCase("23110001")).thenReturn(Optional.of(sv1));
        when(userRepository.findByEmailIgnoreCase("sv2@vju.ac.vn")).thenReturn(Optional.of(sv2));
        when(userRepository.findByStudentCodeIgnoreCase("99999999")).thenReturn(Optional.empty());

        ImportAttendanceResponse res = csvImportService.importAttendance(officer, draftEvent.getId(),
                new ImportAttendanceRequest(List.of(
                        new AttendanceImportRow("23110001", null, "Nguyen A", AttendanceStatus.PRESENT),
                        new AttendanceImportRow(null, "sv2@vju.ac.vn", "Tran B", AttendanceStatus.LATE),
                        new AttendanceImportRow("23110001", null, "Duplicate", AttendanceStatus.PRESENT),
                        new AttendanceImportRow("99999999", null, "Unknown", AttendanceStatus.PRESENT)
                ), true, "Đồng bộ Google Forms"));

        assertEquals(4, res.totalRows());
        assertEquals(2, res.importedCount());
        assertEquals(2, res.createdRegistrationsCount());
        assertEquals(2, res.skippedCount());
        assertEquals(2, res.errors().size());
    }

    @Test
    void importAttendance_rejectsEventThatHasNotStarted() {
        Actor officer = new Actor(UUID.randomUUID());
        draftEvent.setStatus(EventStatus.OPEN_REGISTRATION);
        when(eventRepository.lockById(draftEvent.getId())).thenReturn(Optional.of(draftEvent));
        when(eventRepository.findWithRelationsById(draftEvent.getId())).thenReturn(Optional.of(draftEvent));
        when(authorizationService.hasPermission(officer, EventConstants.PERMISSION_ATTENDANCE, club.getId(), null)).thenReturn(true);
        when(authorizationService.hasPermission(officer, EventConstants.PERMISSION_ATTENDANCE_EDIT, club.getId(), null)).thenReturn(false);

        ApiException ex = assertThrows(ApiException.class, () -> csvImportService.importAttendance(
                officer, draftEvent.getId(),
                new ImportAttendanceRequest(List.of(new AttendanceImportRow("23110001", null, null, AttendanceStatus.PRESENT)), true, null)));
        assertEquals("EVENT_NOT_STARTED", ex.getCode());
    }

    @Test
    void importAttendance_rejectsLockedAttendance() {
        Actor officer = new Actor(UUID.randomUUID());
        draftEvent.setStatus(EventStatus.COMPLETED);
        draftEvent.setAttendanceLockedAt(OffsetDateTime.now(FIXED_CLOCK));
        when(eventRepository.lockById(draftEvent.getId())).thenReturn(Optional.of(draftEvent));
        when(eventRepository.findWithRelationsById(draftEvent.getId())).thenReturn(Optional.of(draftEvent));
        when(authorizationService.hasPermission(officer, EventConstants.PERMISSION_ATTENDANCE, club.getId(), null)).thenReturn(true);
        when(authorizationService.hasPermission(officer, EventConstants.PERMISSION_ATTENDANCE_EDIT, club.getId(), null)).thenReturn(false);

        ApiException ex = assertThrows(ApiException.class, () -> csvImportService.importAttendance(
                officer, draftEvent.getId(),
                new ImportAttendanceRequest(List.of(new AttendanceImportRow("23110001", null, null, AttendanceStatus.PRESENT)), true, null)));
        assertEquals("ATTENDANCE_LOCKED", ex.getCode());
    }

    @Test
    void certificateListManagement_allowsDoanVjuOfficerCrossUnitAccess() {
        Actor dtnOfficer = new Actor(UUID.randomUUID());
        when(clubRepository.findByCodeIgnoreCase("DOANVJU")).thenReturn(Optional.of(dtnClub));
        when(authorizationService.hasPermission(dtnOfficer, CertificateConstants.PERMISSION_VIEW, dtnClub.getId(), null)).thenReturn(false);
        when(authorizationService.hasPermission(dtnOfficer, CertificateConstants.PERMISSION_ISSUE, dtnClub.getId(), null)).thenReturn(false);
        when(authorizationService.hasPermission(dtnOfficer, EventConstants.PERMISSION_VIEW, dtnClub.getId(), null)).thenReturn(true);
        when(certificateRepository.findAllByOrderByIssuedAtDesc()).thenReturn(List.of());

        var res = certificateService.listManagement(dtnOfficer, null, null, null, null, null, 0, 10);
        assertNotNull(res.summary());
        assertEquals(0, res.total());
    }
}
