package com.vju.club.dto.request;

import com.vju.club.enums.DepartmentStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public record ClubActivityTypePatchRequest(
        @Size(max = 120) String name,
        @Size(max = 500) String description,
        Boolean allowMemberWalkInAttendance,
        DepartmentStatus status,
        @Min(0) @Max(9999) Integer sortOrder
) {
}
