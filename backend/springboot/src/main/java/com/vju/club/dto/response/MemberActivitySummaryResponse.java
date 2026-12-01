package com.vju.club.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record MemberActivitySummaryResponse(
        UUID userId,
        UUID clubId,
        long attendedEventCount,
        long recordedAttendanceCount,
        int attendanceRate,
        MemberEventActivity latestActivity,
        List<SemesterActivitySummary> semesters,
        List<MemberEventActivity> eventHistory
) {
    public record MemberEventActivity(
            UUID eventId,
            String title,
            String academicTerm,
            OffsetDateTime startTime,
            String attendanceStatus,
            OffsetDateTime checkedAt
    ) {
    }

    public record SemesterActivitySummary(
            String academicTerm,
            long attendedEventCount,
            long recordedAttendanceCount,
            int attendanceRate
    ) {
    }
}
