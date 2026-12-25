package com.vju.club.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class MembershipImportDtos {
    private MembershipImportDtos() {
    }

    public record MemberImportRow(
            @Size(max = 320) String email,
            @Size(max = 64) String studentCode,
            @Size(max = 200) String departmentName
    ) {
    }

    public record ImportMembersRequest(
            @NotEmpty(message = "Danh sách nhập không được để trống")
            @Size(max = 500, message = "Tối đa 500 dòng mỗi lần nhập")
            List<@Valid MemberImportRow> rows,
            Boolean assignDepartmentIfMatched
    ) {
    }

    public record ImportMemberError(
            int rowNumber,
            String identifier,
            String code,
            String message
    ) {
    }

    public record ImportMembersResponse(
            int totalRows,
            int importedCount,
            int skippedCount,
            int departmentAssignedCount,
            List<ImportMemberError> errors
    ) {
    }
}
