package com.vju.club.dto;

import com.vju.club.enums.AttendanceStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class AttendanceImportDtos {
    private AttendanceImportDtos() {}

    public record AttendanceImportRow(
            @Size(max = 64) String studentCode,
            @Size(max = 255) String email,
            @Size(max = 200) String fullName,
            AttendanceStatus status
    ) {}

    public record ImportAttendanceRequest(
            @NotEmpty @Size(max = 2000) List<@Valid AttendanceImportRow> rows,
            Boolean autoRegisterMissing,
            @Size(max = 300) String reason
    ) {}

    public record ImportAttendanceError(
            int rowNumber,
            String identifier,
            String reason
    ) {}

    public record ImportAttendanceResponse(
            int totalRows,
            int importedCount,
            int createdRegistrationsCount,
            int updatedCount,
            int skippedCount,
            List<ImportAttendanceError> errors
    ) {}
}
