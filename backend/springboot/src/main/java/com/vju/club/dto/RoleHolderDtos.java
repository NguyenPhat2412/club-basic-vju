package com.vju.club.dto;

import com.vju.club.enums.PermissionScope;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class RoleHolderDtos {
    private RoleHolderDtos() {
    }

    public enum RoleHolderFilter {
        /** The end date is within 30 days. */
        EXPIRING,
        /** Officer or administrator who has not turned on two-factor authentication. */
        NO_TWO_FACTOR,
        /** The account is locked or inactive but still holds the role. */
        INACTIVE_ACCOUNT
    }

    public record RoleHolderResponse(
            UUID assignmentId,
            UUID userId,
            String fullName,
            String email,
            String accountStatus,
            boolean twoFactorEnabled,
            UUID roleId,
            String roleCode,
            String roleName,
            PermissionScope scope,
            String clubCode,
            String departmentName,
            OffsetDateTime grantedAt,
            String grantedByName,
            OffsetDateTime expiresAt
    ) {
    }

    public record RoleHolderListResponse(List<RoleHolderResponse> items, long total, int offset, int limit) {
    }

    /** A null {@code expiresAt} removes the end date. */
    public record ChangeRoleTermRequest(OffsetDateTime expiresAt, @Size(max = 1000) String reason) {
    }
}
