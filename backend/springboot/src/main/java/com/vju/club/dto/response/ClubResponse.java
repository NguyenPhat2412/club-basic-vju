package com.vju.club.dto.response;

import com.vju.club.dto.record.ClubOverviewConfig;

import java.io.Serializable;
import java.time.OffsetDateTime;
import java.util.UUID;

public record ClubResponse(
        UUID id,
        String code,
        String name,
        String logoUrl,
        String coverUrl,
        String description,
        String activityField,
        String contactEmail,
        ClubOverviewConfig overviewConfig,
        String status,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        String facebookUrl,
        boolean requireOpenRecruitmentForm,
        Integer maxApplicationsPerApplicant,
        long followersCount
) implements Serializable {
    public ClubResponse(UUID id, String code, String name, String logoUrl, String coverUrl,
                        String description, String activityField, String contactEmail,
                        ClubOverviewConfig overviewConfig, String status,
                        OffsetDateTime createdAt, OffsetDateTime updatedAt) {
        this(id, code, name, logoUrl, coverUrl, description, activityField, contactEmail,
                overviewConfig, status, createdAt, updatedAt, null, false, null, 0L);
    }

    public ClubResponse(UUID id, String code, String name, String logoUrl, String coverUrl,
                        String description, String activityField, String contactEmail,
                        ClubOverviewConfig overviewConfig, String status,
                        OffsetDateTime createdAt, OffsetDateTime updatedAt, String facebookUrl) {
        this(id, code, name, logoUrl, coverUrl, description, activityField, contactEmail,
                overviewConfig, status, createdAt, updatedAt, facebookUrl, false, null, 0L);
    }

    public ClubResponse(UUID id, String code, String name, String logoUrl, String coverUrl,
                        String description, String activityField, String contactEmail,
                        ClubOverviewConfig overviewConfig, String status,
                        OffsetDateTime createdAt, OffsetDateTime updatedAt, String facebookUrl,
                        boolean requireOpenRecruitmentForm, Integer maxApplicationsPerApplicant) {
        this(id, code, name, logoUrl, coverUrl, description, activityField, contactEmail,
                overviewConfig, status, createdAt, updatedAt, facebookUrl,
                requireOpenRecruitmentForm, maxApplicationsPerApplicant, 0L);
    }

    public static ClubResponse copyWithFollowersCount(ClubResponse src, long nextFollowersCount) {
        return new ClubResponse(src.id, src.code, src.name, src.logoUrl, src.coverUrl, src.description,
                src.activityField, src.contactEmail, src.overviewConfig, src.status, src.createdAt,
                src.updatedAt, src.facebookUrl, src.requireOpenRecruitmentForm,
                src.maxApplicationsPerApplicant, Math.max(0L, nextFollowersCount));
    }
}
