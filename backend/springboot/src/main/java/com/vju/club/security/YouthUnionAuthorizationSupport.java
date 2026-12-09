package com.vju.club.security;

import com.vju.club.common.DirectiveConstants;
import com.vju.club.common.EventConstants;
import com.vju.club.entity.Club;
import com.vju.club.entity.EventCoHost;
import com.vju.club.enums.CoHostStatus;
import com.vju.club.error.ApiException;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.EventCoHostRepository;
import com.vju.club.repository.UserPermissionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Enforces strict Youth Union (DOANVJU) hierarchical authority and ACCEPTED co-host delegation.
 * Prevents regular club officers holding shared role codes (e.g. CLUB_PRESIDENT) from
 * invoking Youth Union top-down directive or event-approval operations.
 */
@Component
@RequiredArgsConstructor
public class YouthUnionAuthorizationSupport {

    private final ClubRepository clubRepository;
    private final PermissionAuthorizationService authorizationService;
    private final UserPermissionRepository userPermissionRepository;
    private final EventCoHostRepository eventCoHostRepository;

    public Optional<Club> findYouthUnionClub() {
        return clubRepository.findByCodeIgnoreCase(DirectiveConstants.DOAN_VJU_CODE);
    }

    public boolean isYouthUnionClub(Club club) {
        return club != null && DirectiveConstants.DOAN_VJU_CODE.equalsIgnoreCase(club.getCode());
    }

    public boolean hasYouthUnionPermission(Actor actor, String permissionKey) {
        return hasYouthUnionPermission(actor, permissionKey, null);
    }

    public boolean hasYouthUnionPermission(Actor actor, String permissionKey, UUID departmentId) {
        if (actor == null) {
            return false;
        }
        if (authorizationService.hasGlobalPermission(actor, permissionKey)
                || authorizationService.hasGlobalPermission(actor, "user.view")) {
            return true;
        }
        Optional<Club> dtnOpt = findYouthUnionClub();
        if (dtnOpt.isEmpty()) {
            return false;
        }
        UUID dtnId = dtnOpt.get().getId();
        if (authorizationService.hasPermission(actor, permissionKey, dtnId, departmentId)) {
            return true;
        }
        if (departmentId == null) {
            // Also allow department-scoped Youth Union officers (Ủy viên BCH / Trưởng ban mảng thuộc DOANVJU)
            return userPermissionRepository.findEffective(actor.id()).stream()
                    .anyMatch(row -> permissionKey.equals(row.getPermissionKey())
                            && dtnId.equals(row.getClubId()));
        }
        return false;
    }

    public void requireYouthUnionPermission(Actor actor, String permissionKey, UUID departmentId) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        if (!hasYouthUnionPermission(actor, permissionKey, departmentId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "YOUTH_UNION_SCOPE_REQUIRED",
                    "Chỉ cán bộ Đoàn Thanh niên VJU hoặc Quản trị hệ thống mới có quyền thực hiện thao tác chỉ đạo này");
        }
    }

    public boolean isYouthUnionApprover(Actor actor) {
        if (actor == null) {
            return false;
        }
        return hasYouthUnionPermission(actor, EventConstants.PERMISSION_APPROVE)
                || hasYouthUnionPermission(actor, EventConstants.PERMISSION_UPDATE)
                || hasYouthUnionPermission(actor, "club.update");
    }

    /**
     * Checks whether actor holds the given permission in any ACCEPTED co-host club of the event.
     * Clubs with INVITED, DECLINED, or REMOVED status are strictly rejected.
     */
    public boolean hasAcceptedCoHostPermission(Actor actor, UUID eventId, String permissionKey) {
        if (actor == null || eventId == null) {
            return false;
        }
        List<EventCoHost> accepted = eventCoHostRepository.findByEventIdAndStatus(eventId, CoHostStatus.ACCEPTED);
        for (EventCoHost ch : accepted) {
            if (authorizationService.hasPermission(actor, permissionKey, ch.getClubId(), null)) {
                return true;
            }
            boolean hasDeptPerm = userPermissionRepository.findEffective(actor.id()).stream()
                    .anyMatch(row -> permissionKey.equals(row.getPermissionKey())
                            && ch.getClubId().equals(row.getClubId()));
            if (hasDeptPerm) {
                return true;
            }
        }
        return false;
    }

    public Set<UUID> getPermittedClubsIncludingDepartment(Actor actor, String permissionKey) {
        Set<UUID> result = new LinkedHashSet<>();
        if (actor == null) {
            return result;
        }
        for (UserPermissionRepository.EffectivePermissionRow row : userPermissionRepository.findEffective(actor.id())) {
            if (permissionKey.equals(row.getPermissionKey()) && row.getClubId() != null) {
                result.add(row.getClubId());
            }
        }
        return result;
    }
}
