package com.vju.club.dto.response;

import java.util.UUID;

public record DuesRemindResponse(
        UUID cycleId,
        int remindedCount
) {
}
