package com.vju.club.dto.request;

import static com.vju.club.common.ClubConstants.*;
import static com.vju.club.common.UserConstants.WEB_URL_PATTERN;
import com.vju.club.annotation.ValidClubCode;
import com.vju.club.dto.record.ClubOverviewConfig;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.hibernate.validator.constraints.URL;

public record ClubRequest(
        @NotBlank @Size(max = MAX_CODE_LENGTH) @ValidClubCode String code,
        @NotBlank @Size(max = MAX_NAME_LENGTH) String name,
        @Size(max = MAX_URL_LENGTH) @URL(regexp = WEB_URL_PATTERN) String logoUrl,
        @Size(max = MAX_URL_LENGTH) @URL(regexp = WEB_URL_PATTERN) String coverUrl,
        @Size(max = MAX_DESCRIPTION_LENGTH) String description,
        @Size(max = MAX_ACTIVITY_FIELD_LENGTH) String activityField,
        @Email @Size(max = MAX_EMAIL_LENGTH) String contactEmail,
        @Valid ClubOverviewConfig overviewConfig,
        @Size(max = MAX_URL_LENGTH) String facebookUrl,
        Boolean requireOpenRecruitmentForm,
        @Min(0) @Max(20) Integer maxApplicationsPerApplicant
) {
    public ClubRequest(
            String code,
            String name,
            String logoUrl,
            String coverUrl,
            String description,
            String activityField,
            String contactEmail
    ) {
        this(code, name, logoUrl, coverUrl, description, activityField, contactEmail, null, null, null, null);
    }

    public ClubRequest(
            String code,
            String name,
            String logoUrl,
            String coverUrl,
            String description,
            String activityField,
            String contactEmail,
            ClubOverviewConfig overviewConfig
    ) {
        this(code, name, logoUrl, coverUrl, description, activityField, contactEmail, overviewConfig, null, null, null);
    }

    public ClubRequest(
            String code,
            String name,
            String logoUrl,
            String coverUrl,
            String description,
            String activityField,
            String contactEmail,
            ClubOverviewConfig overviewConfig,
            String facebookUrl
    ) {
        this(code, name, logoUrl, coverUrl, description, activityField, contactEmail, overviewConfig, facebookUrl, null, null);
    }
}
