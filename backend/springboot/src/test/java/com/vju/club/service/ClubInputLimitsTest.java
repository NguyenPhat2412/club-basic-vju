package com.vju.club.service;

import com.vju.club.common.ClubConstants;
import com.vju.club.dto.record.ClubOverviewConfig;
import com.vju.club.dto.request.ClubPatchRequest;
import com.vju.club.dto.request.ClubRequest;
import com.vju.club.dto.request.CreateClubPostRequest;
import com.vju.club.dto.request.UpdateClubPostRequest;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ClubInputLimitsTest {
    private static Validator validator;

    @BeforeAll
    static void setUpValidator() {
        validator = Validation.buildDefaultValidatorFactory().getValidator();
    }

    @Test
    void clubRequestAcceptsExactFacebookStyleBoundaryLengths() {
        var valid = new ClubRequest(
                "A".repeat(ClubConstants.MAX_CODE_LENGTH),
                "N".repeat(ClubConstants.MAX_NAME_LENGTH),
                null,
                null,
                "D".repeat(ClubConstants.MAX_DESCRIPTION_LENGTH),
                "F".repeat(ClubConstants.MAX_ACTIVITY_FIELD_LENGTH),
                "club@vju.ac.vn"
        );
        assertThat(validator.validate(valid)).isEmpty();
    }

    @Test
    void clubRequestRejectsOverLimitCodeNameFieldAndBio() {
        var overCode = new ClubRequest("A".repeat(ClubConstants.MAX_CODE_LENGTH + 1), "CLB", null, null, null, null, null);
        var overName = new ClubRequest("VJUTEST", "N".repeat(ClubConstants.MAX_NAME_LENGTH + 1), null, null, null, null, null);
        var overField = new ClubRequest("VJUTEST", "CLB", null, null, null, "F".repeat(ClubConstants.MAX_ACTIVITY_FIELD_LENGTH + 1), null);
        var overDesc = new ClubRequest("VJUTEST", "CLB", null, null, "D".repeat(ClubConstants.MAX_DESCRIPTION_LENGTH + 1), null, null);

        assertThat(validator.validate(overCode)).isNotEmpty();
        assertThat(validator.validate(overName)).isNotEmpty();
        assertThat(validator.validate(overField)).isNotEmpty();
        assertThat(validator.validate(overDesc)).isNotEmpty();
    }

    @Test
    void clubPatchRequestEnforcesMatchingLimits() {
        var overPatch = new ClubPatchRequest(
                null,
                "N".repeat(ClubConstants.MAX_NAME_LENGTH + 1),
                null,
                null,
                "D".repeat(ClubConstants.MAX_DESCRIPTION_LENGTH + 1),
                "F".repeat(ClubConstants.MAX_ACTIVITY_FIELD_LENGTH + 1),
                null
        );
        assertThat(validator.validate(overPatch)).hasSizeGreaterThanOrEqualTo(3);
    }

    @Test
    void overviewConfigEnforcesStrictTextAndItemCaps() {
        var validOverview = new ClubOverviewConfig(
                "SPORTS",
                "S".repeat(ClubConstants.MAX_SLOGAN_LENGTH),
                "L".repeat(ClubConstants.MAX_CAMPUS_LOCATION_LENGTH),
                "T".repeat(ClubConstants.MAX_OPERATING_SCHEDULE_LENGTH),
                List.of("metrics", "highlights"),
                List.of(new ClubOverviewConfig.CustomMetric(
                        "M".repeat(ClubConstants.MAX_METRIC_LABEL_LENGTH),
                        "V".repeat(ClubConstants.MAX_METRIC_VALUE_LENGTH),
                        "B".repeat(ClubConstants.MAX_METRIC_SUB_LENGTH)
                )),
                List.of(new ClubOverviewConfig.HighlightItem(
                        "H".repeat(ClubConstants.MAX_HIGHLIGHT_TITLE_LENGTH),
                        "G".repeat(ClubConstants.MAX_HIGHLIGHT_TAG_LENGTH),
                        "X".repeat(ClubConstants.MAX_HIGHLIGHT_DESC_LENGTH)
                ))
        );
        assertThat(validator.validate(validOverview)).isEmpty();

        var overSlogan = new ClubOverviewConfig(
                "SPORTS",
                "S".repeat(ClubConstants.MAX_SLOGAN_LENGTH + 1),
                null, null, null, null, null
        );
        var overMetricValue = new ClubOverviewConfig(
                "SPORTS", null, null, null, null,
                List.of(new ClubOverviewConfig.CustomMetric("KPI", "V".repeat(ClubConstants.MAX_METRIC_VALUE_LENGTH + 1), null)),
                null
        );
        var overHighlightDesc = new ClubOverviewConfig(
                "SPORTS", null, null, null, null, null,
                List.of(new ClubOverviewConfig.HighlightItem("Award", "Tag", "X".repeat(ClubConstants.MAX_HIGHLIGHT_DESC_LENGTH + 1)))
        );
        var tooManyMetrics = new ClubOverviewConfig(
                "SPORTS", null, null, null, null,
                List.of(
                        new ClubOverviewConfig.CustomMetric("M1", "1", null),
                        new ClubOverviewConfig.CustomMetric("M2", "2", null),
                        new ClubOverviewConfig.CustomMetric("M3", "3", null),
                        new ClubOverviewConfig.CustomMetric("M4", "4", null),
                        new ClubOverviewConfig.CustomMetric("M5", "5", null)
                ),
                null
        );

        assertThat(validator.validate(overSlogan)).isNotEmpty();
        assertThat(validator.validate(overMetricValue)).isNotEmpty();
        assertThat(validator.validate(overHighlightDesc)).isNotEmpty();
        assertThat(validator.validate(tooManyMetrics)).isNotEmpty();
    }

    @Test
    void clubPostRequestsEnforceTitleAndContentLimits() {
        assertThat(validator.validate(new CreateClubPostRequest(
                "T".repeat(ClubConstants.MAX_POST_TITLE_LENGTH),
                "C".repeat(ClubConstants.MAX_POST_CONTENT_LENGTH),
                null, false
        ))).isEmpty();

        assertThat(validator.validate(new CreateClubPostRequest(
                "T".repeat(ClubConstants.MAX_POST_TITLE_LENGTH + 1),
                "OK", null, false
        ))).isNotEmpty();

        assertThat(validator.validate(new UpdateClubPostRequest(
                null, "C".repeat(ClubConstants.MAX_POST_CONTENT_LENGTH + 1), null, null
        ))).isNotEmpty();
    }

    @Test
    void textSanitizersStripControlCharactersAndCollapseBlankLineSpam() {
        assertThat(ClubConstants.sanitizeSingleLine("  CLB\u0000\t  VJU\u200B\n  Tech  "))
                .isEqualTo("CLB VJU Tech");
        assertThat(ClubConstants.sanitizeMultiline("Line 1\r\n\r\n\r\n\r\n\r\nLine 2\u0007\u200B"))
                .isEqualTo("Line 1\n\nLine 2");
        assertThat(ClubConstants.sanitizeMultiline("   \n\n\u200B  ")).isNull();
    }
}
