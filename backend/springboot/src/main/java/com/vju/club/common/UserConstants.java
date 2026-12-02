package com.vju.club.common;

public final class UserConstants {
    private UserConstants() {
    }

    public static final String PERMISSION_VIEW = "user.view";
    public static final String PERMISSION_CREATE = "user.create";
    public static final String PERMISSION_UPDATE = "user.update";
    public static final String PERMISSION_ACTIVE = "user.active";
    public static final String PERMISSION_INACTIVE = "user.inactive";
    public static final String PERMISSION_RESET_PASSWORD = "user.reset_password";
    public static final String PERMISSION_MANAGE = "user.manage";
    public static final String PERMISSION_DELETE = "user.delete";

    public static final String DEFAULT_SORT_BY = "createdAt";
    public static final String DEFAULT_SORT_DIRECTION = "desc";

    public static final int MIN_PASSWORD_LENGTH = 8;
    public static final int MAX_PASSWORD_LENGTH = 100;
    public static final int MAX_PASSWORD_BYTES = 72;
    public static final String PHONE_PATTERN = "^[0-9+().\\- ]*$";
    public static final String STUDENT_CODE_PATTERN = "^\\d{6,12}$";
    public static final String WEB_URL_PATTERN = "^(https?://.+)?$";

    public static boolean isValidStrictPhone(String raw) {
        if (raw == null || raw.isBlank()) {
            return true;
        }
        String trimmed = raw.trim();
        if (!trimmed.matches("^[0-9+().\\- ]+$")) {
            return false;
        }
        // Reject misplaced '+' anywhere after index 0 (e.g. "0951(54)+21") or unbalanced parentheses
        if (trimmed.indexOf('+', 1) >= 0) {
            return false;
        }
        int depth = 0;
        for (int i = 0; i < trimmed.length(); i++) {
            char ch = trimmed.charAt(i);
            if (ch == '(') {
                depth++;
                if (depth > 1) return false;
            } else if (ch == ')') {
                depth--;
                if (depth < 0) return false;
            }
        }
        if (depth != 0) {
            return false;
        }
        String compact = trimmed.replaceAll("[\\s.\\-()]", "");
        return compact.matches("^(?:0\\d{9,10}|\\+[1-9]\\d{8,14})$");
    }
}
