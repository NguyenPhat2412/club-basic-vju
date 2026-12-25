package com.vju.club.dto.request;

import java.time.OffsetDateTime;
import com.vju.club.enums.PermissionScope;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record AssignRoleRequest(
        @NotNull UUID roleId,
        @NotNull PermissionScope scope,
        UUID clubId,
        UUID departmentId,
        @Size(max = 1000) String reason,
        OffsetDateTime expiresAt
) {
    public AssignRoleRequest(UUID roleId, PermissionScope scope, UUID clubId, UUID departmentId, String reason) {
        this(roleId, scope, clubId, departmentId, reason, null);
    }
}
