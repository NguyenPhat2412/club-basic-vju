package com.vju.club.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ClubActivityTypeRequest(
        @Size(max = 64) String code,
        @NotBlank @Size(max = 120) String name,
        @Size(max = 500) String description,
        Boolean allowMemberWalkInAttendance,
        @Min(0) @Max(9999) Integer sortOrder
) {
}
