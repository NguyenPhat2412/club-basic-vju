package com.vju.club.dto;

import com.vju.club.enums.UnionBookStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class UnionMemberDtos {
    private UnionMemberDtos() {
    }

    public record UnionMemberResponse(
            UUID id,
            String studentCode,
            String fullName,
            String cohort,
            String branch,
            UnionBookStatus bookStatus,
            OffsetDateTime updatedAt
    ) {
    }

    /** {@code cohorts} and {@code branches} list every value in the book, for the filters. */
    public record UnionMemberListResponse(
            List<UnionMemberResponse> items,
            long total,
            int offset,
            int limit,
            List<String> cohorts,
            List<String> branches
    ) {
    }

    /** Blank fields keep the stored value of a member already in the book; {@code bookStatus} is checked per row. */
    public record UnionMemberRow(
            @Size(max = 50) String studentCode,
            @Size(max = 200) String fullName,
            @Size(max = 30) String cohort,
            @Size(max = 120) String branch,
            @Size(max = 60) String bookStatus
    ) {
    }

    public record ImportUnionMembersRequest(
            @NotEmpty(message = "Danh sách nhập không được để trống")
            @Size(max = 500, message = "Tối đa 500 dòng mỗi lần nhập")
            List<@NotNull @Valid UnionMemberRow> rows
    ) {
    }

    public record ImportUnionMemberError(int rowNumber, String identifier, String message) {
    }

    public record ImportUnionMembersResponse(
            int totalRows,
            int createdCount,
            int updatedCount,
            List<ImportUnionMemberError> errors
    ) {
    }
}
