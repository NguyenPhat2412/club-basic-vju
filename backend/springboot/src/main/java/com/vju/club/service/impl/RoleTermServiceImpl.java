package com.vju.club.service.impl;

import com.vju.club.common.PermissionConstants;
import com.vju.club.dto.RoleHolderDtos.ChangeRoleTermRequest;
import com.vju.club.dto.RoleHolderDtos.RoleHolderFilter;
import com.vju.club.dto.RoleHolderDtos.RoleHolderListResponse;
import com.vju.club.dto.RoleHolderDtos.RoleHolderResponse;
import com.vju.club.dto.response.UserRoleResponse;
import com.vju.club.entity.PermissionAuditLog;
import com.vju.club.entity.UserRole;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.PermissionAuditAction;
import com.vju.club.enums.PermissionScope;
import com.vju.club.error.ApiException;
import com.vju.club.mapper.RoleMapper;
import com.vju.club.repository.PermissionAuditLogRepository;
import com.vju.club.repository.UserRoleRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.GrantGuard;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.AuditService;
import com.vju.club.service.NotificationService;
import com.vju.club.service.TwoFactorOtpService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Who holds which role, until when. Permissions stop at the end date by themselves (view effective_user_permissions). */
@Service
@RequiredArgsConstructor
public class RoleTermServiceImpl {
    private static final int REMINDER_DAYS = 7;
    private static final DateTimeFormatter VN_DATE =
            DateTimeFormatter.ofPattern("dd/MM/yyyy").withZone(ZoneId.of("Asia/Ho_Chi_Minh"));

    /** Roles every member gets on joining are left out unless asked for: they are not positions to review. */
    private static final String HOLDERS = """
            FROM user_roles ur
            JOIN roles r ON r.id = ur.role_id
            JOIN users u ON u.id = ur.user_id
            LEFT JOIN users g ON g.id = ur.granted_by
            LEFT JOIN departments d ON d.id = ur.department_id
            LEFT JOIN clubs c ON c.id = COALESCE(ur.club_id, d.club_id)
            WHERE ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at > now())
              AND ((CAST(:roleId AS uuid) IS NULL AND NOT r.granted_on_join) OR r.id = CAST(:roleId AS uuid))
              AND (:search = '' OR u.full_name ILIKE '%' || :search || '%' OR u.email ILIKE '%' || :search || '%'
                   OR u.student_code ILIKE '%' || :search || '%')
              AND (:filter <> 'EXPIRING' OR ur.expires_at <= now() + interval '30 days')
              AND (:filter <> 'INACTIVE_ACCOUNT' OR u.status <> 'ACTIVE')
              AND (:filter <> 'NO_TWO_FACTOR' OR (NOT u.two_factor_enabled
                   AND (r.code = 'SYSTEM_ADMIN' OR (r.scope = 'CLUB' AND r.max_holders > 0))))
            """;

    private final NamedParameterJdbcTemplate jdbc;
    private final UserRoleRepository userRoleRepository;
    private final PermissionAuditLogRepository auditLogRepository;
    private final PermissionAuthorizationService authorizationService;
    private final GrantGuard grantGuard;
    private final TwoFactorOtpService twoFactorOtpService;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final RoleMapper roleMapper;
    private final Clock clock;

    @Transactional(readOnly = true)
    public RoleHolderListResponse listHolders(Actor actor, UUID roleId, RoleHolderFilter filter, String search,
                                              int offset, int limit) {
        authorizationService.require(actor, PermissionConstants.PERMISSION_VIEW, null, null);
        var params = new MapSqlParameterSource()
                .addValue("roleId", roleId == null ? null : roleId.toString())
                .addValue("filter", filter == null ? "" : filter.name())
                .addValue("search", search == null ? "" : search.strip())
                .addValue("limit", limit)
                .addValue("offset", offset);
        Long total = jdbc.queryForObject("SELECT count(*) " + HOLDERS, params, Long.class);
        List<RoleHolderResponse> items = jdbc.query("""
                SELECT ur.id, u.id AS user_id, u.full_name, u.email, u.status, u.two_factor_enabled, r.id AS role_id,
                       r.code AS role_code, r.name AS role_name, ur.scope, c.code AS club_code, d.name AS department_name,
                       ur.granted_at, g.full_name AS granted_by_name, ur.expires_at
                """ + HOLDERS + """
                ORDER BY array_position(ARRAY['GLOBAL', 'CLUB', 'DEPARTMENT'], ur.scope::text), c.code, d.name, r.name, u.full_name, ur.id
                LIMIT :limit OFFSET :offset
                """, params, (rs, n) -> new RoleHolderResponse(
                rs.getObject("id", UUID.class), rs.getObject("user_id", UUID.class), rs.getString("full_name"),
                rs.getString("email"), rs.getString("status"), rs.getBoolean("two_factor_enabled"),
                rs.getObject("role_id", UUID.class), rs.getString("role_code"), rs.getString("role_name"),
                PermissionScope.valueOf(rs.getString("scope")), rs.getString("club_code"), rs.getString("department_name"),
                rs.getObject("granted_at", OffsetDateTime.class), rs.getString("granted_by_name"),
                rs.getObject("expires_at", OffsetDateTime.class)));
        return new RoleHolderListResponse(items, total == null ? 0 : total, offset, limit);
    }

    /** Extends, shortens or removes the end date. Needs the same rights as assigning the role. */
    @Transactional
    public UserRoleResponse changeTerm(Actor actor, UUID userId, UUID assignmentId, ChangeRoleTermRequest request) {
        OffsetDateTime now = OffsetDateTime.now(clock);
        UserRole assignment = userRoleRepository.findByIdAndUser_Id(assignmentId, userId)
                .filter(ur -> ur.getRevokedAt() == null
                        && (ur.getExpiresAt() == null || ur.getExpiresAt().isAfter(now)))
                .orElse(null);
        if (assignment == null) {
            authorizationService.require(actor, PermissionConstants.PERMISSION_ASSIGN, null, null);
            throw new ApiException(HttpStatus.NOT_FOUND, "ROLE_ASSIGNMENT_NOT_FOUND", "Role assignment not found");
        }
        UUID departmentId = assignment.getDepartment() == null ? null : assignment.getDepartment().getId();
        authorizationService.require(actor, PermissionConstants.PERMISSION_ASSIGN, clubOf(assignment), departmentId);
        if (userId.equals(actor.id())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CANNOT_CHANGE_OWN_TERM",
                    "Bạn không thể tự đổi thời hạn vai trò của mình");
        }
        RoleServiceImpl.requireValidExpiry(assignment.getRole(), request.expiresAt(), now);
        grantGuard.requireCanGrantRole(actor, assignment.getRole(), assignment.getScope(),
                assignment.getClub() == null ? null : assignment.getClub().getId(), assignment.getDepartment());
        CriticalActionOtpSupport.requireIfEnabled(twoFactorOtpService, actor.id(), "ROLE_CHANGE", null);

        Map<String, Object> before = termValues(assignment, null);
        assignment.setExpiresAt(request.expiresAt());
        userRoleRepository.saveAndFlush(assignment);
        auditService.recordChange(actor.id(), AuditAction.ROLE_TERM_CHANGED, assignmentId, clubOf(assignment),
                before, termValues(assignment, request.reason()));
        return roleMapper.toUserRoleResponse(assignment);
    }

    /** Marks lapsed assignments as revoked, so lists and position limits follow, and reminds holders a week ahead. */
    @Scheduled(fixedDelayString = "${app.roles.expiry-check-interval:300000}")
    @Transactional
    public int processExpiries() {
        OffsetDateTime now = OffsetDateTime.now(clock);
        int expired = 0;
        for (UserRole ur : userRoleRepository.findActiveExpiringBy(now.plusDays(REMINDER_DAYS))) {
            boolean lapsed = !ur.getExpiresAt().isAfter(now);
            String position = "Vai trò " + ur.getRole().getName() + unitOf(ur);
            String date = VN_DATE.format(ur.getExpiresAt());
            if (lapsed) {
                ur.revoke(now, null);
                userRoleRepository.saveAndFlush(ur);
                logExpiry(ur);
                expired++;
            }
            notificationService.create(ur.getUser().getId(),
                    lapsed ? "Vai trò đã hết hạn" : "Vai trò sắp hết hạn",
                    lapsed ? position + " của bạn đã hết hạn ngày " + date + "."
                            : position + " của bạn hết hạn ngày " + date + ". Hãy bàn giao công việc hoặc đề nghị gia hạn.",
                    "CLUB", clubOf(ur),
                    (lapsed ? "ROLE_EXPIRED:" : "ROLE_EXPIRING:") + ur.getId() + ":" + ur.getExpiresAt().toEpochSecond());
        }
        return expired;
    }

    private void logExpiry(UserRole ur) {
        PermissionAuditLog log = new PermissionAuditLog();
        // the log needs an actor: whoever gave the role, or its holder when the system did
        log.setActorUser(ur.getGrantedBy() == null ? ur.getUser() : ur.getGrantedBy());
        log.setTargetUser(ur.getUser());
        log.setRole(ur.getRole());
        log.setAction(PermissionAuditAction.REVOKE);
        log.setScope(ur.getScope());
        log.setClub(ur.getClub());
        log.setDepartment(ur.getDepartment());
        log.setReason("Hết thời hạn");
        auditLogRepository.saveAndFlush(log);
        auditService.record(null, AuditAction.ROLE_EXPIRED, ur.getId(), clubOf(ur), termValues(ur, null), null);
    }

    private static Map<String, Object> termValues(UserRole ur, String reason) {
        Map<String, Object> values = new HashMap<>();
        values.put("userId", ur.getUser().getId());
        values.put("roleCode", ur.getRole().getCode());
        values.put("expiresAt", ur.getExpiresAt());
        if (reason != null && !reason.isBlank()) values.put("reason", reason.strip());
        return values;
    }

    private static String unitOf(UserRole ur) {
        if (ur.getDepartment() != null) return " tại " + ur.getDepartment().getName() + " · " + ur.getDepartment().getClub().getName();
        return ur.getClub() == null ? "" : " tại " + ur.getClub().getName();
    }

    private static UUID clubOf(UserRole ur) {
        if (ur.getClub() != null) return ur.getClub().getId();
        return ur.getDepartment() == null ? null : ur.getDepartment().getClub().getId();
    }
}
