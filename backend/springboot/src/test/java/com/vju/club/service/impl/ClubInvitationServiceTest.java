package com.vju.club.service.impl;

import com.vju.club.dto.request.CreateClubInvitationsRequest;
import com.vju.club.dto.response.AcceptClubInvitationResponse;
import com.vju.club.dto.response.BatchClubInvitationResponse;
import com.vju.club.dto.response.PublicClubInvitationResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.ClubInvitation;
import com.vju.club.entity.Department;
import com.vju.club.entity.Membership;
import com.vju.club.entity.User;
import com.vju.club.enums.ClubInvitationStatus;
import com.vju.club.enums.ClubInvitationType;
import com.vju.club.enums.MembershipStatus;
import com.vju.club.error.ApiException;
import com.vju.club.repository.ClubInvitationRepository;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.DepartmentMemberRepository;
import com.vju.club.repository.DepartmentRepository;
import com.vju.club.repository.MembershipRepository;
import com.vju.club.repository.UserRepository;
import com.vju.club.repository.UserRoleRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.AuditService;
import com.vju.club.service.NotificationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ClubInvitationServiceTest {
    @Mock private ClubInvitationRepository invitationRepository;
    @Mock private ClubRepository clubRepository;
    @Mock private DepartmentRepository departmentRepository;
    @Mock private UserRepository userRepository;
    @Mock private MembershipRepository membershipRepository;
    @Mock private DepartmentMemberRepository departmentMemberRepository;
    @Mock private UserRoleRepository userRoleRepository;
    @Mock private PermissionAuthorizationService authorizationService;
    @Mock private AuditService auditService;
    @Mock private NotificationService notificationService;

    private final Clock clock = Clock.fixed(Instant.parse("2026-12-09T10:00:00Z"), ZoneOffset.UTC);
    private ClubInvitationServiceImpl service;

    private UUID clubId;
    private UUID leaderId;
    private UUID deptId;
    private Club club;
    private User leader;
    private Department dept;
    private Actor leaderActor;

    @BeforeEach
    void setUp() {
        service = new ClubInvitationServiceImpl(
                invitationRepository, clubRepository, departmentRepository, userRepository,
                membershipRepository, departmentMemberRepository, userRoleRepository,
                authorizationService, auditService, notificationService, clock);
        clubId = UUID.randomUUID();
        leaderId = UUID.randomUUID();
        deptId = UUID.randomUUID();

        club = new Club();
        club.setId(clubId);
        club.setCode("ARC");
        club.setName("CLB Học thuật & NCKH (ARC)");

        leader = new User();
        leader.setId(leaderId);
        leader.setEmail("leader@st.vju.ac.vn");
        leader.setFullName("Nguyễn Thị BCN");

        dept = new Department();
        dept.setId(deptId);
        dept.setClub(club);
        dept.setName("Ban A (Academic)");

        leaderActor = new Actor(leaderId);
    }

    @Test
    void createBatch_parsesNamedEmails_deduplicatesAndSkipsInvalidOrExistingMembers() {
        User activeMember = new User();
        activeMember.setId(UUID.randomUUID());
        activeMember.setEmail("member@st.vju.ac.vn");

        when(clubRepository.findById(clubId)).thenReturn(Optional.of(club));
        when(userRepository.findById(leaderId)).thenReturn(Optional.of(leader));
        when(departmentRepository.findById(deptId)).thenReturn(Optional.of(dept));
        when(userRepository.findByEmailIgnoreCase("minhanh@st.vju.ac.vn")).thenReturn(Optional.empty());
        when(userRepository.findByEmailIgnoreCase("member@st.vju.ac.vn")).thenReturn(Optional.of(activeMember));
        when(membershipRepository.existsByUser_IdAndClub_IdAndStatus(activeMember.getId(), clubId, MembershipStatus.ACTIVE))
                .thenReturn(true);
        when(invitationRepository.findLatestPendingByClubAndEmail(clubId, "minhanh@st.vju.ac.vn"))
                .thenReturn(Optional.empty());
        when(invitationRepository.saveAndFlush(any(ClubInvitation.class))).thenAnswer(inv -> {
            ClubInvitation item = inv.getArgument(0);
            item.setId(UUID.randomUUID());
            return item;
        });

        BatchClubInvitationResponse result = service.createBatch(leaderActor, clubId, new CreateClubInvitationsRequest(
                List.of("Nguyễn Minh Anh <MinhAnh@st.vju.ac.vn>", "minhanh@st.vju.ac.vn", "not-an-email", "member@st.vju.ac.vn"),
                "JOIN_DIRECT",
                deptId,
                "Mời bạn vào Ban A nhé!",
                7));

        assertThat(result.created()).hasSize(1);
        assertThat(result.created().getFirst().email()).isEqualTo("minhanh@st.vju.ac.vn");
        assertThat(result.created().getFirst().inviteeName()).isEqualTo("Nguyễn Minh Anh");
        assertThat(result.created().getFirst().inviteUrl()).contains("/invite/");
        assertThat(result.skipped()).hasSize(3);
        assertThat(result.skipped()).extracting(BatchClubInvitationResponse.SkippedClubInvitationResponse::reason)
                .containsExactly("DUPLICATE_IN_REQUEST", "INVALID_EMAIL", "ALREADY_ACTIVE_MEMBER");
    }

    @Test
    void acceptByToken_joinDirect_createsActiveMembershipAndDepartmentAssignment() {
        User student = new User();
        student.setId(UUID.randomUUID());
        student.setEmail("student@st.vju.ac.vn");
        student.setFullName("Trần Sinh Viên");
        Actor studentActor = new Actor(student.getId());

        ClubInvitation invitation = new ClubInvitation();
        invitation.setId(UUID.randomUUID());
        invitation.setClub(club);
        invitation.setDepartment(dept);
        invitation.setEmail("student@st.vju.ac.vn");
        invitation.setInviteType(ClubInvitationType.JOIN_DIRECT);
        invitation.setStatus(ClubInvitationStatus.PENDING);
        invitation.setInvitedBy(leader);
        invitation.setExpiresAt(OffsetDateTime.now(clock).plusDays(5));

        when(invitationRepository.findByTokenHash(any())).thenReturn(Optional.of(invitation));
        when(userRepository.findById(student.getId())).thenReturn(Optional.of(student));
        when(membershipRepository.findFirstByUser_IdAndClub_IdAndStatusNot(student.getId(), clubId, MembershipStatus.LEFT))
                .thenReturn(Optional.empty());
        when(membershipRepository.saveAndFlush(any(Membership.class))).thenAnswer(inv -> {
            Membership m = inv.getArgument(0);
            m.setId(UUID.randomUUID());
            return m;
        });
        when(departmentMemberRepository.findByDepartment_IdAndMembership_Id(eq(deptId), any()))
                .thenReturn(Optional.empty());
        when(invitationRepository.saveAndFlush(any(ClubInvitation.class))).thenAnswer(inv -> inv.getArgument(0));

        PublicClubInvitationResponse pub = service.getPublicByToken("sample-token");
        assertThat(pub.clubCode()).isEqualTo("ARC");
        assertThat(pub.expired()).isFalse();

        AcceptClubInvitationResponse accepted = service.acceptByToken(studentActor, "sample-token");
        assertThat(accepted.membershipId()).isNotNull();
        assertThat(accepted.redirectPath()).isEqualTo("/clubs/" + clubId);
        assertThat(invitation.getStatus()).isEqualTo(ClubInvitationStatus.ACCEPTED);

        verify(userRoleRepository).grantJoinRoles(student.getId(), clubId, leaderId);
        verify(departmentMemberRepository).saveAndFlush(any());
        verify(notificationService).create(eq(leaderId), any(), any(), eq("CLUB"), eq(clubId), any());
    }

    @Test
    void acceptByToken_emailMismatch_throwsConflict() {
        User other = new User();
        other.setId(UUID.randomUUID());
        other.setEmail("wrong@st.vju.ac.vn");
        other.setFullName("Wrong User");
        Actor otherActor = new Actor(other.getId());

        ClubInvitation invitation = new ClubInvitation();
        invitation.setId(UUID.randomUUID());
        invitation.setClub(club);
        invitation.setEmail("invited@st.vju.ac.vn");
        invitation.setInviteType(ClubInvitationType.APPLY_FORM);
        invitation.setStatus(ClubInvitationStatus.PENDING);
        invitation.setInvitedBy(leader);
        invitation.setExpiresAt(OffsetDateTime.now(clock).plusDays(5));

        when(invitationRepository.findByTokenHash(any())).thenReturn(Optional.of(invitation));
        when(userRepository.findById(other.getId())).thenReturn(Optional.of(other));

        assertThatThrownBy(() -> service.acceptByToken(otherActor, "sample-token"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("invited@st.vju.ac.vn");
    }
}
