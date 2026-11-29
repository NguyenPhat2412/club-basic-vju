package com.vju.club.common;

import java.util.regex.Pattern;

public final class ClubConstants {
    private ClubConstants() {
    }

    public static final String PERMISSION_VIEW = "club.view";
    public static final String PERMISSION_CREATE = "club.create";
    public static final String PERMISSION_UPDATE = "club.update";
    public static final String PERMISSION_STATUS = "club.status";

    public static final String CLUB_CODE_PATTERN = "^[A-Za-z0-9_.-]{1,24}$";
    public static final int MAX_CODE_LENGTH = 24;
    public static final int MAX_NAME_LENGTH = 100;
    public static final int MAX_ACTIVITY_FIELD_LENGTH = 60;
    public static final int MAX_DESCRIPTION_LENGTH = 300;
    public static final int MAX_URL_LENGTH = 500;
    public static final int MAX_EMAIL_LENGTH = 320;

    // Overview config limits (matched 1:1 with frontend Facebook-style counters)
    public static final int MAX_PRESET_LENGTH = 32;
    public static final int MAX_SLOGAN_LENGTH = 140;
    public static final int MAX_CAMPUS_LOCATION_LENGTH = 100;
    public static final int MAX_OPERATING_SCHEDULE_LENGTH = 120;
    public static final int MAX_CUSTOM_METRICS = 4;
    public static final int MAX_METRIC_LABEL_LENGTH = 40;
    public static final int MAX_METRIC_VALUE_LENGTH = 20;
    public static final int MAX_METRIC_SUB_LENGTH = 80;
    public static final int MAX_HIGHLIGHTS = 4;
    public static final int MAX_HIGHLIGHT_TITLE_LENGTH = 80;
    public static final int MAX_HIGHLIGHT_TAG_LENGTH = 30;
    public static final int MAX_HIGHLIGHT_DESC_LENGTH = 220;

    // Club feed post limits
    public static final int MAX_POST_TITLE_LENGTH = 120;
    public static final int MAX_POST_CONTENT_LENGTH = 2000;

    private static final Pattern CONTROL_SINGLE_LINE = Pattern.compile("[\\p{Cc}\\p{Cf}]");
    private static final Pattern CONTROL_MULTILINE = Pattern.compile("[\\p{Cc}&&[^\\n]]|[\\p{Cf}]");
    private static final Pattern EXCESS_BLANK_LINES = Pattern.compile("\\n{3,}");
    private static final Pattern MULTI_SPACES = Pattern.compile("[ \\t]{2,}");

    /**
     * Strips control/format characters, collapses repeated whitespace to single spaces, and trims.
     */
    public static String sanitizeSingleLine(String raw) {
        if (raw == null) return null;
        String cleaned = CONTROL_SINGLE_LINE.matcher(raw).replaceAll(" ");
        cleaned = MULTI_SPACES.matcher(cleaned).replaceAll(" ").trim();
        return cleaned.isEmpty() ? null : cleaned;
    }

    /**
     * Normalizes CRLF to LF, strips invisible control characters, and caps consecutive blank lines
     * at 2 (prevents vertical layout stretching via pasted Enter spam).
     */
    public static String sanitizeMultiline(String raw) {
        if (raw == null) return null;
        String normalized = raw.replace("\r\n", "\n").replace('\r', '\n');
        normalized = CONTROL_MULTILINE.matcher(normalized).replaceAll("");
        normalized = EXCESS_BLANK_LINES.matcher(normalized).replaceAll("\n\n").trim();
        return normalized.isEmpty() ? null : normalized;
    }
}
