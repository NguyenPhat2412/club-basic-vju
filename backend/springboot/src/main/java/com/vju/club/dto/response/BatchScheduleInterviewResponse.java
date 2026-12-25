package com.vju.club.dto.response;

import java.util.List;
import java.util.UUID;

public record BatchScheduleInterviewResponse(
        List<ClubApplicationResponse> scheduled,
        List<SkippedInterviewItem> skipped
) {
    public record SkippedInterviewItem(
            UUID applicationId,
            String reason
    ) { }
}
