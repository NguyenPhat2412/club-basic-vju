package com.vju.club.service;

import com.vju.club.dto.request.CreateClubApplicationRequest;
import com.vju.club.dto.response.ClubApplicationFormResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.ClubApplicationForm;
import com.vju.club.entity.User;
import com.vju.club.enums.ClubApplicationStatus;
import com.vju.club.enums.ClubStatus;
import com.vju.club.enums.MembershipStatus;
import com.vju.club.enums.UserStatus;
import com.vju.club.error.ApiException;
import com.vju.club.mapper.ClubApplicationMapper;
import com.vju.club.repository.ClubApplicationFileRepository;
import com.vju.club.repository.ClubApplicationFormRepository;
import com.vju.club.repository.ClubApplicationRepository;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.DepartmentMemberRepository;
import com.vju.club.repository.DepartmentRepository;
import com.vju.club.repository.MembershipRepository;
import com.vju.club.repository.UserRepository;
import com.vju.club.repository.UserRoleRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.impl.ClubApplicationServiceImpl;
import com.vju.club.storage.DocumentStorage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ClubRecruitmentLimitsTest {

    @Mock private ClubApplicationRepository applicationRepository;
    @Mock private ClubRepository clubRepository;
    @Mock private UserRepository userRepository;
    @Mock private MembershipRepository membershipRepository;
    @Mock private PermissionAuthorizationService authorizationService;
    @Mock private AuditService auditService;
    @Mock private NotificationService notificationService;
    @Mock private ClubApplicationMapper clubApplicationMapper;
    @Mock private UserRoleRepository userRoleRepository;
    @Mock private ClubApplicationFormRepository formRepository;
    @Mock private ClubApplicationFileRepository fileRepository;
    @Mock private DepartmentRepository departmentRepository;
    @Mock private DepartmentMemberRepository departmentMemberRepository;
    @Mock private DocumentFileInspector fileInspector;
    @Mock private DocumentStorage documentStorage;
    @Mock private SystemSettingsService settingsService;

    private ClubApplicationServiceImpl service;
    private UUID clubId;
    private UUID studentId;
    private Actor studentActor;
    private Club club;
    private User student;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(Instant.parse("2026-12-01T00:00:00Z"), ZoneOffset.UTC);
        service = new ClubApplicationServiceImpl(
                applicationRepository, clubRepository, userRepository, membershipRepository,
                authorizationService, auditService, clock, notificationService, clubApplicationMapper,
                userRoleRepository, formRepository, fileRepository, departmentRepository,
                departmentMemberRepository, fileInspector, documentStorage, settingsService
        );
        clubId = UUID.randomUUID();
        studentId = UUID.randomUUID();
        studentActor = new Actor(studentId);

        club = new Club();
        club.setId(clubId);
        club.setCode("TEST");
        club.setName("Test Club");
        club.setStatus(ClubStatus.ACTIVE);

        student = new User();
        student.setId(studentId);
        student.setFullName("Nguyen Van A");
        student.setStatus(UserStatus.ACTIVE);
    }

    private CreateClubApplicationRequest sampleReq() {
        return new CreateClubApplicationRequest(
                "Em muốn tham gia CLB", null, null, null, null, null, null, null, null, null, null, null, null, null
        );
    }

    @Test
    void requireOpenRecruitmentFormBlocksWhenNoFormExists() {
        club.setRequireOpenRecruitmentForm(true);
        when(clubRepository.findById(clubId)).thenReturn(Optional.of(club));
        when(userRepository.findById(studentId)).thenReturn(Optional.of(student));
        when(membershipRepository.findFirstByUser_IdAndClub_IdAndStatusNot(studentId, clubId, MembershipStatus.LEFT))
                .thenReturn(Optional.empty());
        when(applicationRepository.findByApplicant_IdAndClub_IdAndStatus(studentId, clubId, ClubApplicationStatus.PENDING))
                .thenReturn(Optional.empty());
        when(formRepository.findFirstByClub_IdAndStatusOrderByIsDefaultDescCreatedAtDesc(clubId, "OPEN"))
                .thenReturn(Optional.empty());

        ApiException ex = assertThrows(ApiException.class, () -> service.create(studentActor, clubId, sampleReq()));
        assertEquals("APPLICATION_FORM_CLOSED", ex.getCode());

        when(formRepository.findFirstByClub_IdAndStatusOrderByIsDefaultDescCreatedAtDesc(clubId, "CLOSED"))
                .thenReturn(Optional.empty());
        when(departmentRepository.findByClub_IdAndStatusOrderByNameAsc(clubId, com.vju.club.enums.DepartmentStatus.ACTIVE))
                .thenReturn(List.of());
        ClubApplicationFormResponse active = service.getActiveFormForClub(studentActor, clubId);
        assertEquals("CLOSED", active.status());
    }

    @Test
    void formQuotaReachedBlocksAdditionalApplications() {
        UUID formId = UUID.randomUUID();
        ClubApplicationForm form = new ClubApplicationForm();
        form.setId(formId);
        form.setClub(club);
        form.setStatus("OPEN");
        form.setMaxApplications(25);
        form.setMaxSubmissionsPerApplicant(1);

        when(clubRepository.findById(clubId)).thenReturn(Optional.of(club));
        when(userRepository.findById(studentId)).thenReturn(Optional.of(student));
        when(membershipRepository.findFirstByUser_IdAndClub_IdAndStatusNot(studentId, clubId, MembershipStatus.LEFT))
                .thenReturn(Optional.empty());
        when(applicationRepository.findByApplicant_IdAndClub_IdAndStatus(studentId, clubId, ClubApplicationStatus.PENDING))
                .thenReturn(Optional.empty());
        when(formRepository.findFirstByClub_IdAndStatusOrderByIsDefaultDescCreatedAtDesc(clubId, "OPEN"))
                .thenReturn(Optional.of(form));
        when(applicationRepository.countByForm_IdAndStatusNot(formId, ClubApplicationStatus.CANCELLED)).thenReturn(25L);

        ApiException ex = assertThrows(ApiException.class, () -> service.create(studentActor, clubId, sampleReq()));
        assertEquals("APPLICATION_FORM_QUOTA_REACHED", ex.getCode());
    }

    @Test
    void formAttemptLimitAndClubAttemptLimitAreEnforced() {
        UUID formId = UUID.randomUUID();
        ClubApplicationForm form = new ClubApplicationForm();
        form.setId(formId);
        form.setClub(club);
        form.setStatus("OPEN");
        form.setMaxSubmissionsPerApplicant(1);

        when(clubRepository.findById(clubId)).thenReturn(Optional.of(club));
        when(userRepository.findById(studentId)).thenReturn(Optional.of(student));
        when(membershipRepository.findFirstByUser_IdAndClub_IdAndStatusNot(studentId, clubId, MembershipStatus.LEFT))
                .thenReturn(Optional.empty());
        when(applicationRepository.findByApplicant_IdAndClub_IdAndStatus(studentId, clubId, ClubApplicationStatus.PENDING))
                .thenReturn(Optional.empty());
        when(formRepository.findFirstByClub_IdAndStatusOrderByIsDefaultDescCreatedAtDesc(clubId, "OPEN"))
                .thenReturn(Optional.of(form));
        when(applicationRepository.countByForm_IdAndApplicant_IdAndStatusNot(formId, studentId, ClubApplicationStatus.CANCELLED))
                .thenReturn(1L);

        ApiException exForm = assertThrows(ApiException.class, () -> service.create(studentActor, clubId, sampleReq()));
        assertEquals("APPLICATION_FORM_ATTEMPT_LIMIT", exForm.getCode());

        club.setMaxApplicationsPerApplicant(2);
        when(applicationRepository.countByClub_IdAndApplicant_IdAndStatusNot(clubId, studentId, ClubApplicationStatus.CANCELLED))
                .thenReturn(2L);
        ApiException exClub = assertThrows(ApiException.class, () -> service.create(studentActor, clubId, sampleReq()));
        assertEquals("CLUB_APPLICATION_ATTEMPT_LIMIT", exClub.getCode());
    }
}
