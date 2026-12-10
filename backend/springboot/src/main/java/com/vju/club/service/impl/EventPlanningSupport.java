package com.vju.club.service.impl;

import com.vju.club.common.AcademicTermUtil;
import com.vju.club.dto.request.CreateEventRequest;
import com.vju.club.dto.request.UpdateEventRequest;
import com.vju.club.entity.Event;
import com.vju.club.enums.EventPlanCategory;
import com.vju.club.enums.EventScale;
import com.vju.club.enums.EventStatus;
import com.vju.club.error.ApiException;
import org.springframework.http.HttpStatus;

import java.time.OffsetDateTime;
import java.util.Locale;
import java.util.Set;

/**
 * Normalizes and validates V80 annual-plan fields and two-stage event timestamps.
 */
public final class EventPlanningSupport {
    private static final Set<EventStatus> UNSCHEDULED_ALLOWED_STATUSES = Set.of(
            EventStatus.DRAFT,
            EventStatus.PENDING_APPROVAL,
            EventStatus.REVISION_REQUESTED,
            EventStatus.PLAN_APPROVED,
            EventStatus.CANCELLED
    );

    private EventPlanningSupport() {}

    public static void validateTimestampsForStatus(
            OffsetDateTime startTime,
            OffsetDateTime endTime,
            OffsetDateTime registrationDeadline,
            String tentativeTimeLabel,
            EventStatus targetStatus,
            boolean enforceFutureOnCreate,
            OffsetDateTime now
    ) {
        boolean anyTime = startTime != null || endTime != null || registrationDeadline != null;
        boolean allTimes = startTime != null && endTime != null && registrationDeadline != null;

        if (anyTime && !allTimes) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EVENT_TIME",
                    "Khi đã chọn thời gian cụ thể, cần điền đủ thời gian bắt đầu, kết thúc và hạn đăng ký");
        }
        if (!allTimes) {
            if (!UNSCHEDULED_ALLOWED_STATUSES.contains(targetStatus)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "CONCRETE_EVENT_TIME_REQUIRED",
                        "Cần chốt thời gian bắt đầu, kết thúc và hạn đăng ký cụ thể trước khi mở đăng ký hoặc hoàn thành sự kiện");
            }
            if (tentativeTimeLabel == null || tentativeTimeLabel.isBlank()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EVENT_TIME",
                        "Vui lòng nhập thời gian cụ thể hoặc ghi rõ Thời gian dự kiến (ví dụ: ~ T4/2027, 2 buổi/tuần)");
            }
            return;
        }
        if (!startTime.isBefore(endTime) || registrationDeadline.isAfter(startTime)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EVENT_TIME",
                    "Event startTime must be before endTime and registrationDeadline must not be after startTime");
        }
        if (enforceFutureOnCreate && (!startTime.isAfter(now) || !registrationDeadline.isAfter(now))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EVENT_TIME",
                    "A new event must start, and close registration, in the future");
        }
    }

    public static void applyPlanningFieldsOnCreate(Event event, CreateEventRequest req) {
        event.setAcademicYear(AcademicTermUtil.deriveAcademicYear(req.academicYear(), event.getAcademicTerm(), event.getStartTime()));
        event.setPlanCategory(req.planCategory() != null ? req.planCategory() : EventPlanCategory.GENERAL);
        event.setActivityTier(req.activityTier());
        if (req.eventScale() != null) {
            event.setEventScale(req.eventScale());
        } else if (!event.isAllowPublicAttendees() && !event.isAllowCtv()) {
            event.setEventScale(EventScale.INTERNAL);
        } else {
            event.setEventScale(EventScale.CAMPUS);
        }
        event.setCampusZone(req.campusZone());
        event.setTentativeTimeLabel(cleanText(req.tentativeTimeLabel()));
        event.setDurationLabel(cleanText(req.durationLabel()));
        event.setRequestedBudgetVnd(req.requestedBudgetVnd());
        event.setExternalCoHosts(cleanText(req.externalCoHosts()));
        event.setPlanDocumentUrl(normalizeSafeLink(req.planDocumentUrl(), "planDocumentUrl"));
        event.setBudgetDocumentUrl(normalizeSafeLink(req.budgetDocumentUrl(), "budgetDocumentUrl"));
        event.setPostReportUrl(normalizeSafeLink(req.postReportUrl(), "postReportUrl"));
        event.setPlanNotes(cleanText(req.planNotes()));
    }

    public static void applyPlanningFieldsOnUpdate(Event event, UpdateEventRequest req) {
        if (req.academicYear() != null) {
            event.setAcademicYear(AcademicTermUtil.deriveAcademicYear(req.academicYear(), event.getAcademicTerm(), event.getStartTime()));
        } else if (event.getAcademicYear() == null) {
            event.setAcademicYear(AcademicTermUtil.deriveAcademicYear(null, event.getAcademicTerm(), event.getStartTime()));
        }
        if (req.planCategory() != null) {
            event.setPlanCategory(req.planCategory());
        }
        if (req.activityTier() != null) {
            event.setActivityTier(req.activityTier());
        }
        if (req.eventScale() != null) {
            event.setEventScale(req.eventScale());
        }
        if (req.campusZone() != null) {
            event.setCampusZone(req.campusZone());
        }
        if (req.tentativeTimeLabel() != null) {
            event.setTentativeTimeLabel(cleanText(req.tentativeTimeLabel()));
        }
        if (req.durationLabel() != null) {
            event.setDurationLabel(cleanText(req.durationLabel()));
        }
        if (Boolean.TRUE.equals(req.clearRequestedBudget())) {
            event.setRequestedBudgetVnd(null);
        } else if (req.requestedBudgetVnd() != null) {
            event.setRequestedBudgetVnd(req.requestedBudgetVnd());
        }
        if (req.externalCoHosts() != null) {
            event.setExternalCoHosts(cleanText(req.externalCoHosts()));
        }
        if (req.planDocumentUrl() != null) {
            event.setPlanDocumentUrl(normalizeSafeLink(req.planDocumentUrl(), "planDocumentUrl"));
        }
        if (req.budgetDocumentUrl() != null) {
            event.setBudgetDocumentUrl(normalizeSafeLink(req.budgetDocumentUrl(), "budgetDocumentUrl"));
        }
        if (req.postReportUrl() != null) {
            event.setPostReportUrl(normalizeSafeLink(req.postReportUrl(), "postReportUrl"));
        }
        if (req.planNotes() != null) {
            event.setPlanNotes(cleanText(req.planNotes()));
        }
    }

    public static String normalizeSafeLink(String raw, String fieldName) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String trimmed = raw.strip();
        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (lower.startsWith("https://") || lower.startsWith("http://") || trimmed.startsWith("/api/v1/documents/")) {
            return trimmed;
        }
        throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DOCUMENT_URL",
                "Đường dẫn tài liệu (" + fieldName + ") phải bắt đầu bằng https://, http:// hoặc đường dẫn kho tài liệu hợp lệ");
    }

    public static String cleanText(String raw) {
        if (raw == null) {
            return null;
        }
        String trimmed = raw.strip();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
