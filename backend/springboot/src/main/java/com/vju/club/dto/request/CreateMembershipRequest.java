package com.vju.club.dto.request;

import jakarta.validation.constraints.Size;

import java.util.UUID;

public record CreateMembershipRequest(
        UUID userId,
        @Size(max = 320) String identifier
) {
    public CreateMembershipRequest(UUID userId) {
        this(userId, null);
    }
}
