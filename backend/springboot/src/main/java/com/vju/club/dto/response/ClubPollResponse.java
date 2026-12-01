package com.vju.club.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record ClubPollResponse(
        UUID id,
        UUID clubId,
        UUID departmentId,
        String departmentName,
        String title,
        String description,
        String status,
        boolean allowMultiple,
        boolean anonymous,
        OffsetDateTime closesAt,
        boolean isClosed,
        UUID createdByUserId,
        String createdByName,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        long totalVoters,
        long totalVotes,
        List<UUID> myOptionIds,
        List<ClubPollOptionResponse> options
) {}
