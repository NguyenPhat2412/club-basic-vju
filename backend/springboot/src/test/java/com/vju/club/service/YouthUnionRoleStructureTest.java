package com.vju.club.service;

import com.vju.club.dto.request.AssignClubPositionRequest;
import com.vju.club.dto.response.ClubStructureResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.Department;
import com.vju.club.entity.Role;
import com.vju.club.entity.User;
import com.vju.club.entity.UserRole;
import com.vju.club.enums.ClubStatus;
import com.vju.club.enums.DepartmentStatus;
import com.vju.club.enums.MembershipStatus;
import com.vju.club.enums.PermissionScope;
import com.vju.club.enums.UserStatus;
import com.vju.club.error.ApiException;
import com.vju.club.mapper.RoleMapper;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.DepartmentMemberRepository;
import com.vju.club.repository.DepartmentRepository;
import com.vju.club.repository.MembershipRepository;
import com.vju.club.repository.PermissionAuditLogRepository;
import com.vju.club.repository.PermissionRepository;
import com.vju.club.repository.RoleRepository;
import com.vju.club.repository.UserRepository;
import com.vju.club.repository.UserRoleRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.GrantGuard;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.impl.RoleServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.http.HttpStatus;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.atLeast;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class YouthUnionRoleStructureTest {
    @Mock RoleRepository roleRepository;
    @Mock UserRoleRepository userRoleRepository;
    @Mock PermissionRepository permissionRepository;
    @Mock PermissionAuditLogRepository auditLogRepository;
    @Mock UserRepository userRepository;
    @Mock ClubRepository clubRepository;
    @Mock DepartmentRepository departmentRepository;
    @Mock MembershipRepository membershipRepository;
    @Mock DepartmentMemberRepository departmentMemberRepository;
    @Mock PermissionAuthorizationService authorizationService;
    @Mock AuditService auditService;
    @Mock RoleMapper roleMapper;
    @Mock GrantGuard grantGuard;

    private RoleServiceImpl service;
    private Club doanClub;
    private Department mediaDept;
    private Role presidentRole;
    private Role vicePresidentRole;
    private Role deptHeadRole;
    private Role deptDeputyRole;
    private Role yuOfficerRole;
    private User actorUser;
    private User targetUser;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(Instant.parse("2026-12-21T00:00:00Z"), ZoneOffset.UTC);
        service = new RoleServiceImpl(
                roleRepository, userRoleRepository, permissionRepository, auditLogRepository,
                userRepository, clubRepository, departmentRepository, membershipRepository,
                departmentMemberRepository, authorizationService, clock, auditService, roleMapper, grantGuard);

        doanClub = new Club();
        doanClub.setId(UUID.randomUUID());
        doanClub.setCode("DOANVJU");
        doanClub.setName("Đoàn Thanh niên VJU");
        doanClub.setStatus(ClubStatus.ACTIVE);

        mediaDept = new Department();
        mediaDept.setId(UUID.randomUUID());
        mediaDept.setClub(doanClub);
        mediaDept.setName("Ban Truyền thông Đoàn");
        mediaDept.setStatus(DepartmentStatus.ACTIVE);

        presidentRole = role("CLUB_PRESIDENT", "Chủ nhiệm CLB", PermissionScope.CLUB, 1);
        vicePresidentRole = role("CLUB_VICE_PRESIDENT", "Phó Chủ nhiệm CLB", PermissionScope.CLUB, 2);
        deptHeadRole = role("DEPARTMENT_HEAD", "Trưởng ban", PermissionScope.DEPARTMENT, 1);
        deptDeputyRole = role("DEPARTMENT_DEPUTY", "Phó ban", PermissionScope.DEPARTMENT, 2);
        yuOfficerRole = role("YOUTH_UNION_OFFICER", "Cán bộ Đoàn trường", PermissionScope.CLUB, null);

        actorUser = new User();
        actorUser.setId(UUID.randomUUID());
        actorUser.setEmail("admin@vju.ac.vn");
        actorUser.setStatus(UserStatus.ACTIVE);

        targetUser = new User();
        targetUser.setId(UUID.randomUUID());
        targetUser.setEmail("truongban@st.vju.ac.vn");
        targetUser.setStatus(UserStatus.ACTIVE);

        when(clubRepository.findById(doanClub.getId())).thenReturn(Optional.of(doanClub));
        when(userRepository.findById(actorUser.getId())).thenReturn(Optional.of(actorUser));
        when(userRepository.findById(targetUser.getId())).thenReturn(Optional.of(targetUser));
        when(roleRepository.findActiveLeadershipPositions())
                .thenReturn(List.of(presidentRole, vicePresidentRole, deptHeadRole, deptDeputyRole));
        when(departmentRepository.findByClub_IdOrderByNameAscIdAsc(doanClub.getId())).thenReturn(List.of(mediaDept));
        when(userRoleRepository.findActiveLeadershipInClub(doanClub.getId())).thenReturn(List.of());
    }

    private static Role role(String code, String name, PermissionScope scope, Integer maxHolders) {
        Role r = new Role();
        r.setId(UUID.randomUUID());
        r.setCode(code);
        r.setName(name);
        r.setScope(scope);
        r.setMaxHolders(maxHolders);
        r.setActive(true);
        return r;
    }

    @Test
    void getClubStructureForYouthUnionOmitsPresidentSlotsAndKeepsDepartmentHeadOnly() {
        ClubStructureResponse structure = service.getClubStructure(new Actor(actorUser.getId()), doanClub.getId());

        assertThat(structure.clubPositions()).isEmpty();
        assertThat(structure.departmentPositions()).hasSize(1);
        assertThat(structure.departmentPositions().get(0).roleCode()).isEqualTo("DEPARTMENT_HEAD");
        assertThat(structure.departmentPositions().get(0).departmentId()).isEqualTo(mediaDept.getId());
    }

    @Test
    void assignClubPositionRejectsPresidentAndVicePresidentForYouthUnion() {
        when(roleRepository.findWithPermissions(presidentRole.getId())).thenReturn(Optional.of(presidentRole));
        when(membershipRepository.existsByUser_IdAndClub_IdAndStatus(targetUser.getId(), doanClub.getId(), MembershipStatus.ACTIVE))
                .thenReturn(true);

        AssignClubPositionRequest req = new AssignClubPositionRequest(targetUser.getId(), presidentRole.getId(), null, true, "Test");
        assertThatThrownBy(() -> service.assignClubPosition(new Actor(actorUser.getId()), doanClub.getId(), req))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException apiEx = (ApiException) ex;
                    assertThat(apiEx.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(apiEx.getCode()).isEqualTo("YOUTH_UNION_POSITION_NOT_APPLICABLE");
                });
    }

    @Test
    void assignDepartmentHeadOnYouthUnionAutoGrantsYouthUnionOfficer() {
        when(roleRepository.findWithPermissions(deptHeadRole.getId())).thenReturn(Optional.of(deptHeadRole));
        when(roleRepository.findByCode("YOUTH_UNION_OFFICER")).thenReturn(Optional.of(yuOfficerRole));
        when(roleRepository.findByCode("YOUTH_UNION_LEADER")).thenReturn(Optional.empty());
        when(departmentRepository.findById(mediaDept.getId())).thenReturn(Optional.of(mediaDept));
        when(membershipRepository.existsByUser_IdAndClub_IdAndStatus(targetUser.getId(), doanClub.getId(), MembershipStatus.ACTIVE))
                .thenReturn(true);
        when(departmentMemberRepository.isUserInDepartment(mediaDept.getId(), targetUser.getId())).thenReturn(true);
        when(userRoleRepository.existsActive(any(), any(), any(), any(), any())).thenReturn(false);
        when(userRoleRepository.findActiveHoldersForTarget(deptHeadRole.getId(), PermissionScope.DEPARTMENT, null, mediaDept.getId()))
                .thenReturn(List.of());
        when(userRoleRepository.saveAndFlush(any(UserRole.class))).thenAnswer(inv -> {
            UserRole ur = inv.getArgument(0);
            ur.setId(UUID.randomUUID());
            return ur;
        });

        AssignClubPositionRequest req = new AssignClubPositionRequest(
                targetUser.getId(), deptHeadRole.getId(), mediaDept.getId(), true, "Bổ nhiệm Trưởng ban Đoàn");
        service.assignClubPosition(new Actor(actorUser.getId()), doanClub.getId(), req);

        ArgumentCaptor<UserRole> savedCaptor = ArgumentCaptor.forClass(UserRole.class);
        verify(userRoleRepository, atLeast(2)).saveAndFlush(savedCaptor.capture());
        assertThat(savedCaptor.getAllValues())
                .extracting(ur -> ur.getRole().getCode())
                .containsExactly("DEPARTMENT_HEAD", "YOUTH_UNION_OFFICER");
    }
}
