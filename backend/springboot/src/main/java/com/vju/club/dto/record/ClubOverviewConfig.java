package com.vju.club.dto.record;

import static com.vju.club.common.ClubConstants.*;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.vju.club.common.ClubConstants;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;

import java.io.IOException;
import java.io.Serializable;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

public record ClubOverviewConfig(
        @Size(max = MAX_PRESET_LENGTH) String preset,
        @Size(max = MAX_SLOGAN_LENGTH) String slogan,
        @Size(max = MAX_CAMPUS_LOCATION_LENGTH) String campusLocation,
        @Size(max = MAX_OPERATING_SCHEDULE_LENGTH) String operatingSchedule,
        @Size(max = 10) List<@Size(max = 40) String> enabledBlocks,
        @Size(max = MAX_CUSTOM_METRICS) List<@Valid CustomMetric> customMetrics,
        @Size(max = MAX_HIGHLIGHTS) List<@Valid HighlightItem> highlights
) implements Serializable {

    private static final ObjectMapper JSON = new ObjectMapper()
            .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);

    private static final Set<String> VALID_PRESETS = Set.of(
            "SPORTS", "ACADEMIC_TECH", "CULTURE_ARTS", "VOLUNTEER", "MEDIA_LIFESTYLE"
    );

    private static final Set<String> VALID_BLOCKS = Set.of(
            "metrics", "highlights", "schedule", "departments", "gallery"
    );

    private static final List<String> DEFAULT_BLOCKS = List.of(
            "metrics", "highlights", "schedule", "departments", "gallery"
    );

    public record CustomMetric(
            @Size(max = MAX_METRIC_LABEL_LENGTH) String label,
            @Size(max = MAX_METRIC_VALUE_LENGTH) String value,
            @Size(max = MAX_METRIC_SUB_LENGTH) String sub
    ) implements Serializable {
    }

    public record HighlightItem(
            @Size(max = MAX_HIGHLIGHT_TITLE_LENGTH) String title,
            @Size(max = MAX_HIGHLIGHT_TAG_LENGTH) String tag,
            @Size(max = MAX_HIGHLIGHT_DESC_LENGTH) String description
    ) implements Serializable {
    }

    public static ClubOverviewConfig empty() {
        return new ClubOverviewConfig(null, null, null, null, DEFAULT_BLOCKS, List.of(), List.of());
    }

    public static ClubOverviewConfig normalize(ClubOverviewConfig raw) {
        if (raw == null) {
            return empty();
        }
        String normPreset = trimMax(raw.preset(), 32);
        if (normPreset != null) {
            normPreset = normPreset.toUpperCase(Locale.ROOT);
            if (!VALID_PRESETS.contains(normPreset)) {
                normPreset = null;
            }
        }

        List<String> blocks;
        if (raw.enabledBlocks() == null) {
            blocks = DEFAULT_BLOCKS;
        } else {
            Set<String> dedup = new LinkedHashSet<>();
            for (String b : raw.enabledBlocks()) {
                if (b != null) {
                    String key = b.trim().toLowerCase(Locale.ROOT);
                    if (VALID_BLOCKS.contains(key)) {
                        dedup.add(key);
                    }
                }
            }
            blocks = List.copyOf(dedup);
        }

        List<CustomMetric> metrics = new ArrayList<>();
        if (raw.customMetrics() != null) {
            for (CustomMetric item : raw.customMetrics()) {
                if (item == null) continue;
                String label = trimSingleLine(item.label(), MAX_METRIC_LABEL_LENGTH);
                String value = trimSingleLine(item.value(), MAX_METRIC_VALUE_LENGTH);
                String sub = trimSingleLine(item.sub(), MAX_METRIC_SUB_LENGTH);
                if (label != null && value != null) {
                    metrics.add(new CustomMetric(label, value, sub));
                    if (metrics.size() >= MAX_CUSTOM_METRICS) break;
                }
            }
        }

        List<HighlightItem> highlights = new ArrayList<>();
        if (raw.highlights() != null) {
            for (HighlightItem item : raw.highlights()) {
                if (item == null) continue;
                String title = trimSingleLine(item.title(), MAX_HIGHLIGHT_TITLE_LENGTH);
                String tag = trimSingleLine(item.tag(), MAX_HIGHLIGHT_TAG_LENGTH);
                String description = trimMultiline(item.description(), MAX_HIGHLIGHT_DESC_LENGTH);
                if (title != null) {
                    highlights.add(new HighlightItem(title, tag, description));
                    if (highlights.size() >= MAX_HIGHLIGHTS) break;
                }
            }
        }

        return new ClubOverviewConfig(
                normPreset,
                trimSingleLine(raw.slogan(), MAX_SLOGAN_LENGTH),
                trimSingleLine(raw.campusLocation(), MAX_CAMPUS_LOCATION_LENGTH),
                trimSingleLine(raw.operatingSchedule(), MAX_OPERATING_SCHEDULE_LENGTH),
                blocks,
                List.copyOf(metrics),
                List.copyOf(highlights)
        );
    }

    public static ClubOverviewConfig fromJson(String json) {
        if (json == null || json.isBlank() || "{}".equals(json.trim())) {
            return empty();
        }
        try {
            return normalize(JSON.readValue(json, ClubOverviewConfig.class));
        } catch (IOException ignored) {
            return empty();
        }
    }

    public static String toJson(ClubOverviewConfig config) {
        ClubOverviewConfig normalized = normalize(config);
        try {
            return JSON.writeValueAsString(normalized);
        } catch (JsonProcessingException ignored) {
            return "{}";
        }
    }

    public static String defaultSeedJson(String code, String activityField) {
        String field = activityField != null ? activityField.toLowerCase(Locale.ROOT) : "";
        String preset = field.contains("thể thao") ? "SPORTS"
                : (field.contains("học thuật") || field.contains("công nghệ")) ? "ACADEMIC_TECH"
                : field.contains("tình nguyện") ? "VOLUNTEER"
                : (field.contains("nghệ thuật") || field.contains("văn hoá") || field.contains("mỹ thuật")) ? "CULTURE_ARTS"
                : "MEDIA_LIFESTYLE";
        return toJson(new ClubOverviewConfig(
                preset,
                "Không gian rèn luyện kỹ năng, gắn kết sinh viên VJU tại hai cơ sở Hòa Lạc & Mỹ Đình",
                "Cơ sở Hòa Lạc & Cơ sở Mỹ Đình",
                "Sinh hoạt định kỳ hàng tuần theo lịch Ban chuyên môn",
                DEFAULT_BLOCKS,
                List.of(
                        new CustomMetric("Cơ sở hoạt động", "02 cơ sở", "Hòa Lạc & Mỹ Đình"),
                        new CustomMetric("Đợt tuyển quân", "02 kỳ/năm", "Mùa Thu & Mùa Xuân")
                ),
                List.of(
                        new HighlightItem("Hoạt động thường niên " + code, "Tiêu biểu",
                                "Chương trình trọng điểm kết nối thành viên và cộng tác viên toàn trường.")
                )
        ));
    }

    public List<String> translatableTexts() {
        List<String> out = new ArrayList<>();
        addIfPresent(out, slogan);
        addIfPresent(out, campusLocation);
        addIfPresent(out, operatingSchedule);
        if (customMetrics != null) {
            for (CustomMetric m : customMetrics) {
                addIfPresent(out, m.label());
                addIfPresent(out, m.value());
                addIfPresent(out, m.sub());
            }
        }
        if (highlights != null) {
            for (HighlightItem h : highlights) {
                addIfPresent(out, h.title());
                addIfPresent(out, h.tag());
                addIfPresent(out, h.description());
            }
        }
        return out;
    }

    private static void addIfPresent(List<String> list, String value) {
        if (value != null && !value.isBlank()) {
            list.add(value);
        }
    }

    private static String trimSingleLine(String input, int maxLen) {
        String cleaned = ClubConstants.sanitizeSingleLine(input);
        if (cleaned == null) return null;
        return cleaned.length() <= maxLen ? cleaned : cleaned.substring(0, maxLen).trim();
    }

    private static String trimMultiline(String input, int maxLen) {
        String cleaned = ClubConstants.sanitizeMultiline(input);
        if (cleaned == null) return null;
        return cleaned.length() <= maxLen ? cleaned : cleaned.substring(0, maxLen).trim();
    }

    private static String trimMax(String input, int maxLen) {
        return trimSingleLine(input, maxLen);
    }
}
