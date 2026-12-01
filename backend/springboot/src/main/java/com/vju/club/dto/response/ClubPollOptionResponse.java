package com.vju.club.dto.response;

import java.util.UUID;

public record ClubPollOptionResponse(
        UUID id,
        String label,
        int sortOrder,
        long voteCount,
        int percentage
) {}
