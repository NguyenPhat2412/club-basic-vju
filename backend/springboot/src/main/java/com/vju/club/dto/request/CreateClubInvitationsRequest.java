package com.vju.club.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record CreateClubInvitationsRequest(
        @NotEmpty @Size(min = 1, max = 50) List<@Size(min = 3, max = 320) String> emails,
        @NotNull @Size(max = 24) String inviteType,
        UUID departmentId,
        @Size(max = 500) String note,
        @Min(1) @Max(30) Integer expiresInDays
) { }
