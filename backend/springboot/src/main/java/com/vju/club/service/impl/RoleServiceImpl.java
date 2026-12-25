package com.vju.club.service.impl;

import com.vju.club.error.ApiException;
import com.vju.club.entity.PermissionAuditLog;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.PermissionAuditAction;
import com.vju.club.repository.PermissionAuditLogRepository;
import com.vju.club.service.AuditService;
import com.vju.club.entity.Club;
import com.vju.club.enums.ClubStatus;
import com.vju.club.repository.ClubRepository;
import com.vju.club.entity.Department;
import com.vju.club.entity.DepartmentMember;
import com.vju.club.enums.DepartmentStatus;
import com.vju.club.repository.DepartmentRepository;
import com.vju.club.repository.DepartmentMemberRepository;
import com.vju.club.entity.Membership;
import com.vju.club.enums.MembershipStatus;
import com.vju.club.repository.MembershipRepository;
import com.vju.club.annotation.RequirePermission;
import com.vju.club.common.DepartmentConstants;
import com.vju.club.common.PermissionConstants;
import com.vju.club.common.RoleConstants;
import com.vju.club.entity.Permission;
import com.vju.club.enums.PermissionScope;
import com.vju.club.repository.PermissionRepository;
import com.vju.club.dto.request.AssignClubPositionRequest;
import com.vju.club.dto.request.AssignRoleRequest;
import com.vju.club.dto.request.CreateRoleRequest;
import com.vju.club.dto.request.UpdateRoleRequest;
import com.vju.club.dto.response.ClubPositionHolderResponse;
import com.vju.club.dto.response.ClubPositionSlotResponse;
import com.vju.club.dto.response.ClubStructureResponse;
import com.vju.club.dto.response.RoleResponse;
import com.vju.club.dto.response.UserRoleResponse;
import com.vju.club.entity.Role;
import com.vju.club.entity.UserRole;
import com.vju.club.mapper.RoleMapper;
import com.vju.club.repository.RoleRepository;
import com.vju.club.repository.UserRoleRepository;
import com.vju.club.service.RoleService;
import com.vju.club.entity.User;
import com.vju.club.enums.UserStatus;
import com.vju.club.repository.UserRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.GrantGuard;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.security.ScopeRules;
import com.vju.club.service.NotificationService;
import com.vju.club.service.TwoFactorOtpService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RoleServiceImpl implements RoleService {
    private static final String YOUTH_UNION_CLUB_CODE = "DOANVJU";
    private static final String ROLE_YOUTH_UNION_LEADER = "YOUTH_UNION_LEADER";
    private static final String ROLE_YOUTH_UNION_OFFICER = "YOUTH_UNION_OFFICER";

    private final RoleRepository roleRepository;
    private final UserRoleRepository userRoleRepository;
    private final PermissionRepository permissionRepository;
    private final PermissionAuditLogRepository auditLogRepository;
    private final UserRepository userRepository;
    private final ClubRepository clubRepository;
    private final DepartmentRepository departmentRepository;
    private final MembershipRepository membershipRepository;
    private final DepartmentMemberRepository departmentMemberRepository;
    private final PermissionAuthorizationService authorizationService;
    private final Clock clock;
    private final AuditService auditService;
    private final RoleMapper roleMapper;
    private final GrantGuard grantGuard;

    @Autowired(required = false)
    private NotificationService notificationService;
    @Autowired(required = false)
    private TwoFactorOtpService twoFactorOtpService;

    @Override
    @Transactional(readOnly = true)
    public List<RoleResponse> list(Actor actor) {
        requireAnyOrGlobal(actor, RoleConstants.PERMISSION_VIEW);
        return roleRepository.findAllWithPermissions().stream().map(roleMapper::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public RoleResponse get(Actor actor, UUID roleId) {
        requireAnyOrGlobal(actor, RoleConstants.PERMISSION_VIEW);
        return roleMapper.toResponse(findRole(roleId));
    }

    @Override
    @Transactional
    @RequirePermission(RoleConstants.PERMISSION_MANAGE)
    public RoleResponse create(Actor actor, CreateRoleRequest request) {
        String code = request.code().trim().toUpperCase(Locale.ROOT);
        if (roleRepository.existsByCodeIgnoreCase(code)) {
            throw new ApiException(HttpStatus.CONFLICT, "ROLE_CODE_ALREADY_EXISTS", "Role code is already used");
        }
        Role role = new Role();
        role.setCode(code);
        role.setName(request.name().trim());
        role.setDescription(request.description());
        role.setScope(request.scope());
        role.setPermissions(resolvePermissions(request.permissionIds(), role));
        grantGuard.requireCanGrant(actor, role.getPermissions(), PermissionScope.GLOBAL, null, null);
        CriticalActionOtpSupport.requireIfEnabled(twoFactorOtpService, actor.id(), "ROLE_CHANGE", null);
        Role saved = roleRepository.saveAndFlush(role);
        auditService.record(actor.id(), AuditAction.ROLE_CREATED, saved.getId(), null, null, snapshot(saved));
        return roleMapper.toResponse(saved);
    }

    @Override
    @Transactional
    @RequirePermission(RoleConstants.PERMISSION_MANAGE)
    public RoleResponse update(Actor actor, UUID roleId, UpdateRoleRequest request) {
        Role role = findRole(roleId);
        if (GrantGuard.SYSTEM_ADMIN.equals(role.getCode())
                || (role.isSystem() && (request.name() != null || request.active() != null))) {
            throw new ApiException(HttpStatus.CONFLICT, "SYSTEM_ROLE_IMMUTABLE",
                    "The system administrator role is locked; other system roles only allow permission and description changes");
        }
        Map<String, Object> before = snapshot(role);
        if (request.name() != null) {
            if (request.name().isBlank()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ROLE_NAME", "Role name cannot be blank");
            }
            role.setName(request.name().trim());
        }
        if (request.description() != null) role.setDescription(request.description());
        if (request.active() != null) role.setActive(request.active());
        if (request.permissionIds() != null) {
            Set<Permission> permissions = resolvePermissions(request.permissionIds(), role);
            Set<Permission> added = new LinkedHashSet<>(permissions);
            added.removeAll(role.getPermissions());
            grantGuard.requireCanGrant(actor, added, PermissionScope.GLOBAL, null, null);
            role.setPermissions(permissions);
        }
        CriticalActionOtpSupport.requireIfEnabled(twoFactorOtpService, actor.id(), "ROLE_CHANGE", null);
        Role saved = roleRepository.saveAndFlush(role);
        auditService.recordChange(actor.id(), AuditAction.ROLE_UPDATED, roleId, null, before, snapshot(saved));
        return roleMapper.toResponse(saved);
    }

    private Set<Permission> resolvePermissions(Set<UUID> ids, Role role) {
        List<Permission> found = permissionRepository.findAllById(ids);
        if (found.size() != ids.size()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "PERMISSION_NOT_FOUND", "Permission not found");
        }
        for (Permission permission : found) {
            if (!permission.isActive()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "PERMISSION_INACTIVE",
                        "Permission is inactive: " + permission.getPermissionKey());
            }
            if (!ScopeRules.canGrantAt(permission.getScope(), role.getScope())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "ROLE_PERMISSION_SCOPE_MISMATCH",
                        permission.getPermissionKey() + " is " + permission.getScope() + " and cannot belong to a "
                                + role.getScope() + " role");
            }
        }
        return new LinkedHashSet<>(found);
    }

    @Override
    @Transactional(readOnly = true)
    public List<UserRoleResponse> listAssignments(Actor actor, UUID userId) {
        ScopedTargetAccess access = permittedAccessForTarget(actor, userId);
        findUser(userId);
        return userRoleRepository.findActiveByUser(userId).stream()
                .filter(ur -> access == null || access.allows(clubOf(ur),
                        ur.getDepartment() == null ? null : ur.getDepartment().getId()))
                .map(roleMapper::toUserRoleResponse).toList();
    }

    private record ValidatedRoleAssignment(
            Role role,
            PermissionScope scope,
            Club club,
            Department department,
            Club targetClub,
            String reason,
            OffsetDateTime expiresAt) {
    }

    private record RoleAssignmentKey(UUID roleId, PermissionScope scope, UUID clubId, UUID departmentId) {
    }

    @Override
    @Transactional
    public UserRoleResponse assign(Actor actor, UUID userId, AssignRoleRequest request) {
        return assignBatch(actor, userId, List.of(request), null).get(0);
    }

    @Override
    @Transactional
    public List<UserRoleResponse> assignBatch(
            Actor actor, UUID userId, List<AssignRoleRequest> requests, String twoFactorOtp) {
        if (requests == null || requests.isEmpty()) {
            return List.of();
        }
        for (AssignRoleRequest request : requests) {
            if (request.clubId() == null && request.departmentId() == null) {
                requireScopedOrGlobal(actor, PermissionConstants.PERMISSION_ASSIGN, null, null);
            } else if (!authorizationService.hasAnyPermission(actor, PermissionConstants.PERMISSION_ASSIGN)) {
                authorizationService.require(actor, PermissionConstants.PERMISSION_ASSIGN, null, null);
            }
        }
        User actorUser = findUser(actor.id());
        User target = findUser(userId);
        List<ValidatedRoleAssignment> validated = new ArrayList<>(requests.size());
        Set<RoleAssignmentKey> seen = new LinkedHashSet<>();
        for (AssignRoleRequest request : requests) {
            RoleAssignmentKey key = new RoleAssignmentKey(
                    request.roleId(), request.scope(), request.clubId(), request.departmentId());
            if (!seen.add(key)) {
                throw new ApiException(HttpStatus.CONFLICT, "ROLE_ALREADY_ASSIGNED", "Role is already assigned");
            }
            validated.add(validateAssignment(actor, userId, request));
        }
        CriticalActionOtpSupport.requireIfEnabled(twoFactorOtpService, actor.id(), "ROLE_CHANGE", twoFactorOtp);

        List<UserRoleResponse> responses = new ArrayList<>(validated.size());
        for (ValidatedRoleAssignment item : validated) {
            UserRole assignment = new UserRole();
            assignment.setUser(target);
            assignment.setRole(item.role());
            assignment.setScope(item.scope());
            assignment.setClub(item.club());
            assignment.setDepartment(item.department());
            assignment.setGrantedBy(actorUser);
            assignment.setGrantedAt(OffsetDateTime.now(clock));
            assignment.setExpiresAt(item.expiresAt());
            UserRole saved = userRoleRepository.saveAndFlush(assignment);
            ensureActiveClubMembership(target, item.targetClub(), item.department());
            audit(actorUser, saved, PermissionAuditAction.GRANT, item.reason());
            auditService.record(actorUser.getId(), AuditAction.ROLE_ASSIGNED, saved.getId(), clubOf(saved), null,
                    assignmentValues(saved, item.reason()));
            responses.add(roleMapper.toUserRoleResponse(saved));
        }
        return responses;
    }

    private ValidatedRoleAssignment validateAssignment(Actor actor, UUID userId, AssignRoleRequest request) {
        Role role = findRole(request.roleId());
        if (!role.isActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ROLE_INACTIVE", "Role is inactive");
        }
        if (!ScopeRules.canGrantAt(role.getScope(), request.scope())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ROLE_SCOPE_MISMATCH",
                    "A " + role.getScope() + " role cannot be assigned at " + request.scope() + " scope");
        }
        if (!ScopeRules.targetMatches(request.scope(), request.clubId(), request.departmentId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SCOPE_TARGET", "Scope target is invalid");
        }
        Club club = request.clubId() == null ? null : clubRepository.findById(request.clubId())
                .orElseThrow(() -> notFound("CLUB_NOT_FOUND", "Club not found"));
        Department department = request.departmentId() == null ? null : departmentRepository.findById(request.departmentId())
                .orElseThrow(() -> notFound("DEPARTMENT_NOT_FOUND", "Department not found"));
        Club targetClub = club != null ? club : (department != null ? department.getClub() : null);
        UUID targetClubId = targetClub == null ? null : targetClub.getId();
        UUID targetDeptId = department == null ? null : department.getId();
        boolean scopedOnly = requireScopedOrGlobal(actor, PermissionConstants.PERMISSION_ASSIGN, targetClubId, targetDeptId);
        if (scopedOnly && targetClubId != null && membershipRepository != null
                && !membershipRepository.existsByUser_IdAndClub_IdAndStatus(userId, targetClubId, MembershipStatus.ACTIVE)) {
            throw new ApiException(HttpStatus.CONFLICT, "MEMBERSHIP_REQUIRED_FOR_POSITION",
                    "Target user must be an active member of the club before receiving club or department roles");
        }
        if (targetClubId != null && membershipRepository != null
                && membershipRepository.existsByUser_IdAndClub_IdAndStatus(userId, targetClubId, MembershipStatus.SUSPENDED)) {
            throw new ApiException(HttpStatus.CONFLICT, "MEMBERSHIP_NOT_ACTIVE",
                    "Cannot assign club or department roles while membership is suspended");
        }
        requireValidExpiry(role, request.expiresAt(), OffsetDateTime.now(clock));
        grantGuard.requireCanGrantRole(actor, role, request.scope(), request.clubId(), department);
        if (userRoleRepository.existsActive(userId, role.getId(), request.scope(), request.clubId(), request.departmentId())) {
            throw new ApiException(HttpStatus.CONFLICT, "ROLE_ALREADY_ASSIGNED", "Role is already assigned");
        }
        return new ValidatedRoleAssignment(role, request.scope(), club, department, targetClub, request.reason(),
                request.expiresAt());
    }

    private void ensureActiveClubMembership(User target, Club targetClub, Department department) {
        if (targetClub == null || membershipRepository == null) {
            return;
        }
        UUID userId = target.getId();
        UUID clubId = targetClub.getId();
        OffsetDateTime now = OffsetDateTime.now(clock);
        Membership membership = membershipRepository
                .findFirstByUser_IdAndClub_IdAndStatusNot(userId, clubId, MembershipStatus.LEFT)
                .orElseGet(() -> {
                    Membership created = new Membership();
                    created.setUser(target);
                    created.setClub(targetClub);
                    created.setStatus(MembershipStatus.ACTIVE);
                    created.setJoinedAt(now);
                    return membershipRepository.saveAndFlush(created);
                });
        if (department != null
                && departmentMemberRepository != null
                && membership.getStatus() == MembershipStatus.ACTIVE
                && departmentMemberRepository.findByDepartment_IdAndMembership_Id(department.getId(), membership.getId()).isEmpty()) {
            DepartmentMember departmentMember = new DepartmentMember();
            departmentMember.setDepartment(department);
            departmentMember.setMembership(membership);
            departmentMember.setClubId(clubId);
            departmentMember.setJoinedAt(now);
            departmentMemberRepository.saveAndFlush(departmentMember);
        }
    }

    @Override
    @Transactional
    public void revoke(Actor actor, UUID userId, UUID assignmentId) {
        if (!authorizationService.hasAnyPermission(actor, PermissionConstants.PERMISSION_REVOKE)) {
            authorizationService.require(actor, PermissionConstants.PERMISSION_REVOKE, null, null);
        }
        User actorUser = findUser(actor.id());
        UserRole assignment = userRoleRepository.findByIdAndUser_Id(assignmentId, userId)
                .filter(found -> found.getRevokedAt() == null)
                .orElseThrow(() -> notFound("ROLE_ASSIGNMENT_NOT_FOUND", "Role assignment not found"));
        UUID targetClubId = clubOf(assignment);
        UUID targetDeptId = assignment.getDepartment() == null ? null : assignment.getDepartment().getId();
        requireScopedOrGlobal(actor, PermissionConstants.PERMISSION_REVOKE, targetClubId, targetDeptId);
        if (GrantGuard.SYSTEM_ADMIN.equals(assignment.getRole().getCode())) {
            if (userId.equals(actor.id())) {
                throw new ApiException(HttpStatus.CONFLICT, "CANNOT_REVOKE_OWN_ADMIN",
                        "You cannot remove your own system administrator role");
            }
            grantGuard.requireNotLastSystemAdmin(userId);
        }
        grantGuard.requireCanGrantRole(actor, assignment.getRole(), assignment.getScope(),
                assignment.getClub() == null ? null : assignment.getClub().getId(), assignment.getDepartment());
        CriticalActionOtpSupport.requireIfEnabled(twoFactorOtpService, actor.id(), "ROLE_CHANGE", null);
        assignment.revoke(OffsetDateTime.now(clock), actorUser);
        userRoleRepository.saveAndFlush(assignment);
        audit(actorUser, assignment, PermissionAuditAction.REVOKE, null);
        auditService.record(actorUser.getId(), AuditAction.ROLE_REVOKED, assignment.getId(), clubOf(assignment),
                assignmentValues(assignment, null), null);
    }

    private void requireAnyOrGlobal(Actor actor, String permissionKey) {
        if (authorizationService.hasAnyPermission(actor, permissionKey)) return;
        authorizationService.require(actor, permissionKey, null, null);
    }

    private boolean requireScopedOrGlobal(Actor actor, String permissionKey, UUID clubId, UUID departmentId) {
        if ((clubId != null || departmentId != null)
                && authorizationService.hasPermission(actor, permissionKey, clubId, departmentId)) {
            return !authorizationService.hasGlobalPermission(actor, permissionKey);
        }
        authorizationService.require(actor, permissionKey, null, null);
        return false;
    }

    private record ScopedTargetAccess(Set<UUID> clubIds, Set<UUID> departmentIds) {
        boolean allows(UUID clubId, UUID departmentId) {
            if (clubId != null && clubIds.contains(clubId)) return true;
            return departmentId != null && departmentIds.contains(departmentId);
        }
    }

    private ScopedTargetAccess permittedAccessForTarget(Actor actor, UUID targetUserId) {
        if (targetUserId.equals(actor.id()) || authorizationService.hasGlobalPermission(actor, PermissionConstants.PERMISSION_VIEW)) {
            return null;
        }
        Set<UUID> sharedClubs = new LinkedHashSet<>();
        Set<UUID> sharedDepts = new LinkedHashSet<>();
        if (membershipRepository != null) {
            for (UUID cid : authorizationService.getPermittedClubIds(actor, PermissionConstants.PERMISSION_VIEW)) {
                if (isClubTargetMember(targetUserId, cid)) {
                    sharedClubs.add(cid);
                }
            }
            for (Map.Entry<UUID, UUID> entry : authorizationService.getPermittedDepartments(actor, PermissionConstants.PERMISSION_VIEW).entrySet()) {
                if (isClubTargetMember(targetUserId, entry.getValue())) {
                    sharedDepts.add(entry.getKey());
                }
            }
        }
        if (!sharedClubs.isEmpty() || !sharedDepts.isEmpty()) {
            return new ScopedTargetAccess(sharedClubs, sharedDepts);
        }
        authorizationService.require(actor, PermissionConstants.PERMISSION_VIEW, null, null);
        return null;
    }

    private boolean isClubTargetMember(UUID targetUserId, UUID clubId) {
        return membershipRepository.existsByUser_IdAndClub_IdAndStatus(targetUserId, clubId, MembershipStatus.ACTIVE)
                || membershipRepository.existsByUser_IdAndClub_IdAndStatus(targetUserId, clubId, MembershipStatus.SUSPENDED);
    }

    @Override
    @Transactional(readOnly = true)
    @RequirePermission(value = DepartmentConstants.PERMISSION_VIEW, clubId = "clubId")
    public ClubStructureResponse getClubStructure(Actor actor, UUID clubId) {
        Club club = clubRepository.findById(clubId).orElseThrow(() -> notFound("CLUB_NOT_FOUND", "Club not found"));
        boolean isYouthUnion = YOUTH_UNION_CLUB_CODE.equalsIgnoreCase(club.getCode());
        List<Role> positions = roleRepository.findActiveLeadershipPositions();
        List<Department> departments = departmentRepository.findByClub_IdOrderByNameAscIdAsc(clubId);
        List<UserRole> activeAssignments = userRoleRepository.findActiveLeadershipInClub(clubId);

        List<ClubPositionSlotResponse> clubPositions = new ArrayList<>();
        if (!isYouthUnion) {
            for (Role role : positions) {
                if (role.getScope() != PermissionScope.CLUB) continue;
                List<ClubPositionHolderResponse> holders = activeAssignments.stream()
                        .filter(ur -> ur.getScope() == PermissionScope.CLUB && ur.getRole().getId().equals(role.getId()))
                        .map(this::toHolderResponse)
                        .toList();
                clubPositions.add(new ClubPositionSlotResponse(
                        role.getId(),
                        role.getCode(),
                        role.getName(),
                        role.getScope().name(),
                        null,
                        null,
                        null,
                        role.getMaxHolders(),
                        holders
                ));
            }
        }

        List<ClubPositionSlotResponse> departmentPositions = new ArrayList<>();
        for (Department department : departments) {
            for (Role role : positions) {
                if (role.getScope() != PermissionScope.DEPARTMENT) continue;
                if (isYouthUnion && !Integer.valueOf(1).equals(role.getMaxHolders())) continue;
                List<ClubPositionHolderResponse> holders = activeAssignments.stream()
                        .filter(ur -> ur.getScope() == PermissionScope.DEPARTMENT
                                && ur.getDepartment() != null
                                && ur.getDepartment().getId().equals(department.getId())
                                && ur.getRole().getId().equals(role.getId()))
                        .map(this::toHolderResponse)
                        .toList();
                departmentPositions.add(new ClubPositionSlotResponse(
                        role.getId(),
                        role.getCode(),
                        role.getName(),
                        role.getScope().name(),
                        department.getId(),
                        department.getName(),
                        department.getStatus().name(),
                        role.getMaxHolders(),
                        holders
                ));
            }
        }

        return new ClubStructureResponse(clubId, clubPositions, departmentPositions);
    }

    @Override
    @Transactional
    @RequirePermission(value = PermissionConstants.PERMISSION_ASSIGN, clubId = "clubId")
    public UserRoleResponse assignClubPosition(Actor actor, UUID clubId, AssignClubPositionRequest request) {
        User actorUser = findUser(actor.id());
        Club club = clubRepository.findById(clubId).orElseThrow(() -> notFound("CLUB_NOT_FOUND", "Club not found"));
        if (club.getStatus() != ClubStatus.ACTIVE) {
            throw new ApiException(HttpStatus.CONFLICT, "CLUB_INACTIVE", "Club is inactive");
        }
        User target = findUser(request.userId());
        if (target.getStatus() != UserStatus.ACTIVE) {
            throw new ApiException(HttpStatus.CONFLICT, "USER_INACTIVE", "Target user is not active");
        }
        Role role = findRole(request.roleId());
        if (!role.isActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ROLE_INACTIVE", "Role is inactive");
        }
        if (role.getMaxHolders() == null || role.getMaxHolders() <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NOT_ORGANIZATIONAL_POSITION",
                    "Selected role is not an organizational leadership position");
        }
        boolean isYouthUnion = YOUTH_UNION_CLUB_CODE.equalsIgnoreCase(club.getCode());
        if (isYouthUnion) {
            if (role.getScope() == PermissionScope.CLUB) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "YOUTH_UNION_POSITION_NOT_APPLICABLE",
                        "Đoàn Thanh niên theo cơ cấu mới không có chức danh Chủ nhiệm / Phó chủ nhiệm; vui lòng bổ nhiệm Trưởng ban chuyên môn.");
            }
            if (role.getScope() == PermissionScope.DEPARTMENT && !Integer.valueOf(1).equals(role.getMaxHolders())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "YOUTH_UNION_POSITION_NOT_APPLICABLE",
                        "Các ban chuyên môn thuộc Đoàn Thanh niên chỉ áp dụng chức danh Trưởng ban.");
            }
        }
        if (!membershipRepository.existsByUser_IdAndClub_IdAndStatus(target.getId(), clubId, MembershipStatus.ACTIVE)) {
            throw new ApiException(HttpStatus.CONFLICT, "MEMBERSHIP_REQUIRED_FOR_POSITION",
                    "Target user must be an active member of the club before holding an organizational position");
        }

        PermissionScope targetScope;
        Department department = null;
        if (role.getScope() == PermissionScope.CLUB) {
            if (request.departmentId() != null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SCOPE_TARGET",
                        "Club-level position cannot target a specific department");
            }
            targetScope = PermissionScope.CLUB;
        } else if (role.getScope() == PermissionScope.DEPARTMENT) {
            if (request.departmentId() == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SCOPE_TARGET",
                        "Department-level position requires departmentId");
            }
            department = departmentRepository.findById(request.departmentId())
                    .orElseThrow(() -> notFound("DEPARTMENT_NOT_FOUND", "Department not found"));
            if (!department.getClub().getId().equals(clubId)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "DEPARTMENT_CLUB_MISMATCH",
                        "Department does not belong to the specified club");
            }
            if (department.getStatus() != DepartmentStatus.ACTIVE) {
                throw new ApiException(HttpStatus.CONFLICT, "DEPARTMENT_INACTIVE", "Department is inactive");
            }
            if (!departmentMemberRepository.isUserInDepartment(department.getId(), target.getId())) {
                throw new ApiException(HttpStatus.CONFLICT, "DEPARTMENT_MEMBERSHIP_REQUIRED",
                        "Target user must be an active member of the department before holding a department position");
            }
            targetScope = PermissionScope.DEPARTMENT;
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SCOPE_TARGET", "Unsupported position scope");
        }

        UUID targetClubId = targetScope == PermissionScope.CLUB ? clubId : null;
        UUID targetDeptId = department == null ? null : department.getId();
        requireValidExpiry(role, request.expiresAt(), OffsetDateTime.now(clock));
        grantGuard.requireCanGrantRole(actor, role, targetScope, targetClubId, department);

        if (userRoleRepository.existsActive(target.getId(), role.getId(), targetScope, targetClubId, targetDeptId)) {
            throw new ApiException(HttpStatus.CONFLICT, "ROLE_ALREADY_ASSIGNED",
                    "User already holds this organizational position");
        }

        List<UserRole> activeHolders = userRoleRepository.findActiveHoldersForTarget(
                role.getId(), targetScope, targetClubId, targetDeptId);
        boolean replaceHolder = request.replaceHolder() == null || request.replaceHolder();
        if (activeHolders.size() >= role.getMaxHolders()) {
            if (!replaceHolder) {
                throw new ApiException(HttpStatus.CONFLICT, "POSITION_LIMIT_REACHED",
                        "Position holder limit (" + role.getMaxHolders() + ") reached");
            }
            CriticalActionOtpSupport.requireIfEnabled(twoFactorOtpService, actor.id(), "ROLE_CHANGE", null);
            int toRevoke = activeHolders.size() - role.getMaxHolders() + 1;
            OffsetDateTime now = OffsetDateTime.now(clock);
            for (int i = 0; i < toRevoke; i++) {
                UserRole incumbent = activeHolders.get(i);
                incumbent.revoke(now, actorUser);
                userRoleRepository.saveAndFlush(incumbent);
                String revokeReason = "Replaced by " + target.getEmail()
                        + (request.reason() != null && !request.reason().isBlank() ? ": " + request.reason() : "");
                audit(actorUser, incumbent, PermissionAuditAction.REVOKE, revokeReason);
                auditService.record(actorUser.getId(), AuditAction.ROLE_REVOKED, incumbent.getId(), clubId,
                        assignmentValues(incumbent, revokeReason), null);
            }
        } else {
            CriticalActionOtpSupport.requireIfEnabled(twoFactorOtpService, actor.id(), "ROLE_CHANGE", null);
        }

        UserRole assignment = new UserRole();
        assignment.setUser(target);
        assignment.setRole(role);
        assignment.setScope(targetScope);
        assignment.setClub(targetScope == PermissionScope.CLUB ? club : null);
        assignment.setDepartment(department);
        assignment.setGrantedBy(actorUser);
        assignment.setGrantedAt(OffsetDateTime.now(clock));
        assignment.setExpiresAt(request.expiresAt());
        UserRole saved = userRoleRepository.saveAndFlush(assignment);
        audit(actorUser, saved, PermissionAuditAction.GRANT, request.reason());
        auditService.record(actorUser.getId(), AuditAction.ROLE_ASSIGNED, saved.getId(), clubId, null,
                assignmentValues(saved, request.reason()));
        if (isYouthUnion && targetScope == PermissionScope.DEPARTMENT
                && Integer.valueOf(1).equals(role.getMaxHolders())) {
            ensureYouthUnionOfficerForDepartmentHead(actorUser, club, target, request.reason(), request.expiresAt());
        }
        if (notificationService != null && !target.getId().equals(actor.id())) {
            String unit = department != null ? department.getName() + " · " + club.getName() : club.getName();
            notificationService.create(
                    target.getId(),
                    "Bổ nhiệm chức vụ: " + role.getName(),
                    "Bạn đã được bổ nhiệm giữ chức vụ " + role.getName() + " tại " + unit + ".",
                    "CLUB",
                    clubId,
                    "POSITION_ASSIGNED:" + saved.getId()
            );
        }
        return roleMapper.toUserRoleResponse(saved);
    }

    @Override
    @Transactional
    @RequirePermission(value = PermissionConstants.PERMISSION_REVOKE, clubId = "clubId")
    public void revokeClubPosition(Actor actor, UUID clubId, UUID assignmentId) {
        if (!clubRepository.existsById(clubId)) {
            throw notFound("CLUB_NOT_FOUND", "Club not found");
        }
        User actorUser = findUser(actor.id());
        UserRole assignment = userRoleRepository.findActiveInClub(assignmentId, clubId)
                .orElseThrow(() -> notFound("ROLE_ASSIGNMENT_NOT_FOUND", "Position assignment not found in this club"));
        grantGuard.requireCanGrantRole(actor, assignment.getRole(), assignment.getScope(),
                assignment.getClub() == null ? null : assignment.getClub().getId(), assignment.getDepartment());
        CriticalActionOtpSupport.requireIfEnabled(twoFactorOtpService, actor.id(), "ROLE_CHANGE", null);
        assignment.revoke(OffsetDateTime.now(clock), actorUser);
        userRoleRepository.saveAndFlush(assignment);
        audit(actorUser, assignment, PermissionAuditAction.REVOKE, null);
        auditService.record(actorUser.getId(), AuditAction.ROLE_REVOKED, assignment.getId(), clubId,
                assignmentValues(assignment, null), null);
    }

    private void ensureYouthUnionOfficerForDepartmentHead(User actorUser, Club club, User target, String reason,
                                                          OffsetDateTime expiresAt) {
        Role officerRole = roleRepository.findByCode(ROLE_YOUTH_UNION_OFFICER).orElse(null);
        if (officerRole == null || !officerRole.isActive()) {
            return;
        }
        boolean alreadyOfficer = userRoleRepository.existsActive(
                target.getId(), officerRole.getId(), PermissionScope.CLUB, club.getId(), null);
        if (alreadyOfficer) {
            return;
        }
        Role leaderRole = roleRepository.findByCode(ROLE_YOUTH_UNION_LEADER).orElse(null);
        if (leaderRole != null && userRoleRepository.existsActive(
                target.getId(), leaderRole.getId(), PermissionScope.CLUB, club.getId(), null)) {
            return;
        }
        UserRole officerAssignment = new UserRole();
        officerAssignment.setUser(target);
        officerAssignment.setRole(officerRole);
        officerAssignment.setScope(PermissionScope.CLUB);
        officerAssignment.setClub(club);
        officerAssignment.setDepartment(null);
        officerAssignment.setGrantedBy(actorUser);
        officerAssignment.setGrantedAt(OffsetDateTime.now(clock));
        officerAssignment.setExpiresAt(expiresAt);
        UserRole savedOfficer = userRoleRepository.saveAndFlush(officerAssignment);
        String officerReason = (reason == null || reason.isBlank())
                ? "Auto-granted YOUTH_UNION_OFFICER for Youth Union department head"
                : "Auto-granted for Youth Union department head: " + reason;
        audit(actorUser, savedOfficer, PermissionAuditAction.GRANT, officerReason);
        auditService.record(actorUser.getId(), AuditAction.ROLE_ASSIGNED, savedOfficer.getId(), club.getId(), null,
                assignmentValues(savedOfficer, officerReason));
    }

    private ClubPositionHolderResponse toHolderResponse(UserRole ur) {
        User u = ur.getUser();
        return new ClubPositionHolderResponse(
                ur.getId(),
                u.getId(),
                u.getFullName(),
                u.getEmail(),
                u.getStudentCode(),
                u.getAvatarUrl(),
                ur.getGrantedAt(),
                ur.getExpiresAt()
        );
    }

    /** SYSTEM_ADMIN never expires: otherwise the last administrator could lapse and lock everyone out. */
    static void requireValidExpiry(Role role, OffsetDateTime expiresAt, OffsetDateTime now) {
        if (expiresAt == null) return;
        if (GrantGuard.SYSTEM_ADMIN.equals(role.getCode())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SYSTEM_ADMIN_CANNOT_EXPIRE",
                    "Vai trò Quản trị hệ thống không đặt được thời hạn");
        }
        if (!expiresAt.isAfter(now)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ROLE_EXPIRY", "Ngày hết hạn phải ở tương lai");
        }
    }

    private void audit(User actor, UserRole assignment, PermissionAuditAction action, String reason) {
        PermissionAuditLog log = new PermissionAuditLog();
        log.setActorUser(actor);
        log.setTargetUser(assignment.getUser());
        log.setRole(assignment.getRole());
        log.setAction(action);
        log.setScope(assignment.getScope());
        log.setClub(assignment.getClub());
        log.setDepartment(assignment.getDepartment());
        log.setReason(reason);
        auditLogRepository.saveAndFlush(log);
    }

    private static Map<String, Object> snapshot(Role role) {
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("code", role.getCode());
        values.put("name", role.getName());
        values.put("description", role.getDescription());
        values.put("scope", role.getScope());
        values.put("active", role.isActive());
        values.put("permissionKeys", role.getPermissions().stream().map(Permission::getPermissionKey).sorted().toList());
        return values;
    }

    private static Map<String, Object> assignmentValues(UserRole assignment, String reason) {
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("userId", assignment.getUser().getId());
        values.put("roleCode", assignment.getRole().getCode());
        values.put("scope", assignment.getScope());
        values.put("clubId", assignment.getClub() == null ? null : assignment.getClub().getId());
        values.put("departmentId", assignment.getDepartment() == null ? null : assignment.getDepartment().getId());
        if (assignment.getExpiresAt() != null) values.put("expiresAt", assignment.getExpiresAt());
        if (reason != null) values.put("reason", reason);
        return values;
    }

    private static UUID clubOf(UserRole assignment) {
        if (assignment.getClub() != null) return assignment.getClub().getId();
        return assignment.getDepartment() == null ? null : assignment.getDepartment().getClub().getId();
    }

    private Role findRole(UUID id) {
        return roleRepository.findWithPermissions(id).orElseThrow(() -> notFound("ROLE_NOT_FOUND", "Role not found"));
    }

    private User findUser(UUID id) {
        return userRepository.findById(id).orElseThrow(() -> notFound("USER_NOT_FOUND", "User not found"));
    }

    private static ApiException notFound(String code, String message) {
        return new ApiException(HttpStatus.NOT_FOUND, code, message);
    }
}
