package com.vju.club.dto.request;

import java.time.OffsetDateTime;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record AssignClubPositionRequest(
        @NotNull UUID userId,
        @NotNull UUID roleId,
        UUID departmentId,
        Boolean replaceHolder,
        @Size(max = 1000) String reason,
        OffsetDateTime expiresAt
) {
    public AssignClubPositionRequest(UUID userId, UUID roleId, UUID departmentId, Boolean replaceHolder, String reason) {
        this(userId, roleId, departmentId, replaceHolder, reason, null);
    }
}
