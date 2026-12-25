package com.vju.club.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record BatchScheduleInterviewRequest(
        @NotEmpty @Size(min = 1, max = 50) List<UUID> applicationIds,
        @NotNull OffsetDateTime firstInterviewAt,
        @Min(0) @Max(180) Integer intervalMinutes,
        @NotBlank @Size(max = 500) String interviewLocation,
        @Size(max = 1000) String interviewNote
) { }
