package com.vju.club.service;

import com.vju.club.dto.EventConflictDtos.EventConflictCheckResponse;
import com.vju.club.dto.MembershipImportDtos.ImportMembersRequest;
import com.vju.club.dto.MembershipImportDtos.ImportMembersResponse;
import com.vju.club.dto.MembershipImportDtos.MemberImportRow;
import com.vju.club.entity.Club;
import com.vju.club.entity.ClubFinanceTransaction;
import com.vju.club.entity.Department;
import com.vju.club.entity.Event;
import com.vju.club.entity.Membership;
import com.vju.club.entity.User;
import com.vju.club.enums.CampusZone;
import com.vju.club.enums.ClubStatus;
import com.vju.club.enums.DepartmentStatus;
import com.vju.club.enums.EventStatus;
import com.vju.club.enums.MembershipStatus;
import com.vju.club.enums.UserStatus;
import com.vju.club.error.ApiException;
import com.vju.club.mapper.MembershipMapper;
import com.vju.club.repository.ClubApplicationRepository;
import com.vju.club.repository.ClubFinanceTransactionRepository;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.DepartmentMemberRepository;
import com.vju.club.repository.DepartmentRepository;
import com.vju.club.repository.EventRepository;
import com.vju.club.repository.MembershipRepository;
import com.vju.club.repository.UserPermissionRepository;
import com.vju.club.repository.UserRepository;
import com.vju.club.repository.UserRoleRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.impl.ClubFinanceServiceImpl;
import com.vju.club.service.impl.EventApprovalServiceImpl;
import com.vju.club.service.impl.EventConflictServiceImpl;
import com.vju.club.service.impl.MembershipServiceImpl;
import com.vju.club.storage.DocumentStorage;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.ByteArrayInputStream;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class P1OperationalFeaturesTest {

    @Test
    void bulkMemberImportAddsUsersAssignsDepartmentAndReportsPerRowErrors() {
        MembershipRepository membershipRepo = mock(MembershipRepository.class);
        ClubRepository clubRepo = mock(ClubRepository.class);
        UserRepository userRepo = mock(UserRepository.class);
        DepartmentMemberRepository deptMemberRepo = mock(DepartmentMemberRepository.class);
        DepartmentRepository deptRepo = mock(DepartmentRepository.class);
        PermissionAuthorizationService authz = mock(PermissionAuthorizationService.class);
        AuditService audit = mock(AuditService.class);
        MembershipMapper mapper = mock(MembershipMapper.class);
        UserRoleRepository userRoleRepo = mock(UserRoleRepository.class);
        UserPermissionRepository userPermRepo = mock(UserPermissionRepository.class);
        SystemSettingsService settingsService = mock(SystemSettingsService.class);
        ClubApplicationRepository appRepo = mock(ClubApplicationRepository.class);
        Clock fixed = Clock.fixed(Instant.parse("2026-12-21T00:00:00Z"), ZoneOffset.UTC);

        MembershipServiceImpl service = new MembershipServiceImpl(
                membershipRepo, clubRepo, userRepo, deptMemberRepo, authz, fixed,
                audit, mapper, userRoleRepo, userPermRepo, settingsService, appRepo);
        ReflectionTestUtils.setField(service, "departmentRepository", deptRepo);

        UUID clubId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();
        Club club = new Club();
        club.setId(clubId);
        club.setCode("VJUC");
        club.setName("CLB Code VJU");
        club.setStatus(ClubStatus.ACTIVE);

        Department media = new Department();
        media.setId(UUID.randomUUID());
        media.setClub(club);
        media.setName("Ban Truyền thông");
        media.setStatus(DepartmentStatus.ACTIVE);

        User student1 = new User();
        student1.setId(UUID.randomUUID());
        student1.setEmail("22110001@st.vju.ac.vn");
        student1.setStudentCode("22110001");
        student1.setStatus(UserStatus.ACTIVE);

        when(clubRepo.findById(clubId)).thenReturn(Optional.of(club));
        when(deptRepo.findByClub_IdOrderByNameAscIdAsc(clubId)).thenReturn(List.of(media));
        when(userRepo.findByEmailIgnoreCase("22110001@st.vju.ac.vn")).thenReturn(Optional.of(student1));
        when(userRepo.findByEmailIgnoreCase("missing@st.vju.ac.vn")).thenReturn(Optional.empty());
        when(membershipRepo.findFirstByUser_IdAndClub_IdAndStatusNot(student1.getId(), clubId, MembershipStatus.LEFT))
                .thenReturn(Optional.empty());
        when(membershipRepo.saveAndFlush(any(Membership.class))).thenAnswer(inv -> {
            Membership m = inv.getArgument(0);
            m.setId(UUID.randomUUID());
            return m;
        });
        when(appRepo.findForUpdatePending(student1.getId(), clubId)).thenReturn(Optional.empty());
        when(deptMemberRepo.findByDepartment_IdAndMembership_Id(eq(media.getId()), any())).thenReturn(Optional.empty());

        ImportMembersRequest req = new ImportMembersRequest(List.of(
                new MemberImportRow("22110001@st.vju.ac.vn", "22110001", "ban truyền thông"),
                new MemberImportRow("22110001@st.vju.ac.vn", null, null),
                new MemberImportRow("missing@st.vju.ac.vn", null, null)
        ), true);

        ImportMembersResponse res = service.importMembers(new Actor(actorId), clubId, req);
        assertThat(res.totalRows()).isEqualTo(3);
        assertThat(res.importedCount()).isEqualTo(1);
        assertThat(res.skippedCount()).isEqualTo(1);
        assertThat(res.departmentAssignedCount()).isEqualTo(1);
        assertThat(res.errors()).hasSize(1);
        assertThat(res.errors().get(0).code()).isEqualTo("USER_NOT_FOUND");
    }

    @Test
    void eventConflictServiceDetectsNormalizedVenueAndSameCampusOverlaps() {
        EventRepository eventRepo = mock(EventRepository.class);
        EventApprovalServiceImpl approvals = mock(EventApprovalServiceImpl.class);
        when(approvals.isApprover(any())).thenReturn(true);
        EventConflictServiceImpl service = new EventConflictServiceImpl(
                eventRepo, mock(MembershipRepository.class), mock(PermissionAuthorizationService.class), approvals);

        Club otherClub = new Club();
        otherClub.setId(UUID.randomUUID());
        otherClub.setCode("VJUA");
        otherClub.setName("CLB Nghệ thuật");

        OffsetDateTime start = OffsetDateTime.parse("2026-12-25T08:00:00Z");
        OffsetDateTime end = OffsetDateTime.parse("2026-12-25T11:00:00Z");

        Event sameVenue = new Event();
        sameVenue.setId(UUID.randomUUID());
        sameVenue.setClub(otherClub);
        sameVenue.setTitle("Hội thảo Văn hoá Nhật");
        sameVenue.setStatus(EventStatus.OPEN_REGISTRATION);
        sameVenue.setStartTime(start);
        sameVenue.setEndTime(end);
        sameVenue.setLocation("Hội trường A2 - Mỹ Đình");
        sameVenue.setCampusZone(CampusZone.MY_DINH);

        Event sameCampus = new Event();
        sameCampus.setId(UUID.randomUUID());
        sameCampus.setClub(otherClub);
        sameCampus.setTitle("Workshop Vẽ");
        sameCampus.setStatus(EventStatus.PENDING_APPROVAL);
        sameCampus.setStartTime(start.plusHours(1));
        sameCampus.setEndTime(end);
        sameCampus.setLocation("Phòng 305");
        sameCampus.setCampusZone(CampusZone.MY_DINH);

        when(eventRepo.findOverlappingActiveEvents(start, end, null)).thenReturn(List.of(sameVenue, sameCampus));

        EventConflictCheckResponse res = service.checkConflicts(
                new Actor(UUID.randomUUID()), start, end, "hoi truong a2", CampusZone.MY_DINH, null, UUID.randomUUID());

        assertThat(res.hasVenueConflict()).isTrue();
        assertThat(res.totalConflicts()).isEqualTo(2);
        assertThat(res.conflicts().get(0).conflictLevel()).isEqualTo("EXACT_VENUE");
        assertThat(res.conflicts().get(1).conflictLevel()).isEqualTo("SAME_CAMPUS_TIME");
    }

    @Test
    void financeReceiptUploadValidatesMagicBytesAndBlocksCrossClubIdorKeys() {
        ClubFinanceTransactionRepository txRepo = mock(ClubFinanceTransactionRepository.class);
        ClubRepository clubRepo = mock(ClubRepository.class);
        EventRepository eventRepo = mock(EventRepository.class);
        UserRepository userRepo = mock(UserRepository.class);
        PermissionAuthorizationService authz = mock(PermissionAuthorizationService.class);
        AuditService audit = mock(AuditService.class);
        DocumentStorage storage = mock(DocumentStorage.class);

        ClubFinanceServiceImpl service = new ClubFinanceServiceImpl(txRepo, clubRepo, eventRepo, userRepo, authz, audit);
        ReflectionTestUtils.setField(service, "documentStorage", storage);

        UUID clubId = UUID.randomUUID();
        UUID otherClubId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();
        Club club = new Club();
        club.setId(clubId);
        club.setStatus(ClubStatus.ACTIVE);
        when(clubRepo.findById(clubId)).thenReturn(Optional.of(club));

        byte[] pngMagic = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00};
        var uploaded = service.uploadReceipt(
                new Actor(actorId),
                clubId,
                new MockMultipartFile("file", "bill.png", "image/png", pngMagic));
        assertThat(uploaded.receiptStorageKey()).startsWith("finance/" + clubId + "/").endsWith(".png");
        verify(storage).put(eq(uploaded.receiptStorageKey()), any(), eq((long) pngMagic.length), eq("image/png"));

        MockMultipartFile fakeSvg = new MockMultipartFile("file", "evil.png", "image/png", "<svg onload=alert(1)></svg>".getBytes());
        assertThatThrownBy(() -> service.uploadReceipt(new Actor(actorId), clubId, fakeSvg))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.UNSUPPORTED_MEDIA_TYPE));

        assertThatThrownBy(() -> ClubFinanceServiceImpl.sanitizeReceiptStorageKey(otherClubId, uploaded.receiptStorageKey()))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getCode()).isEqualTo("INVALID_RECEIPT_KEY"));

        UUID txId = UUID.randomUUID();
        ClubFinanceTransaction tx = new ClubFinanceTransaction();
        tx.setId(txId);
        tx.setClub(club);
        tx.setReceiptStorageKey(uploaded.receiptStorageKey());
        tx.setReceiptFileName("bill.png");
        tx.setReceiptContentType("image/png");
        when(authz.hasPermission(new Actor(actorId), ClubFinanceServiceImpl.PERMISSION_VIEW, clubId, null)).thenReturn(true);
        when(txRepo.findByIdAndClub_Id(txId, clubId)).thenReturn(Optional.of(tx));
        when(storage.open(uploaded.receiptStorageKey()))
                .thenReturn(new DocumentStorage.StoredObject(new ByteArrayInputStream(pngMagic), pngMagic.length));

        var opened = service.openReceipt(new Actor(actorId), clubId, txId);
        assertThat(opened.fileName()).isEqualTo("bill.png");
        assertThat(opened.contentType()).isEqualTo("image/png");
    }
}
