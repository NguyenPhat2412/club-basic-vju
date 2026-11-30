package com.vju.club.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;
import java.util.List;

public record UpsertClubApplicationFormRequest(
        @NotBlank @Size(max = 200) String title,
        @Size(max = 4000) String description,
        @Size(max = 20) String status,
        OffsetDateTime openAt,
        OffsetDateTime closeAt,
        @Size(max = 50) List<@NotNull @Valid FormFieldDefinition> fields,
        Boolean allowAttachments,
        Boolean requireAttachment,
        @Min(1) @Max(20) Integer maxAttachments,
        Boolean isDefault,
        @Min(0) @Max(10000) Integer maxApplications,
        @Min(0) @Max(20) Integer maxSubmissionsPerApplicant
) {
    public UpsertClubApplicationFormRequest(
            String title,
            String description,
            String status,
            OffsetDateTime openAt,
            OffsetDateTime closeAt,
            List<FormFieldDefinition> fields,
            Boolean allowAttachments,
            Boolean requireAttachment,
            Integer maxAttachments,
            Boolean isDefault
    ) {
        this(title, description, status, openAt, closeAt, fields, allowAttachments,
                requireAttachment, maxAttachments, isDefault, null, null);
    }
}
