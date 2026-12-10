package com.vju.club.service.mail;

import com.vju.club.dto.response.NotificationResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.ClubApplication;
import com.vju.club.entity.Department;
import com.vju.club.entity.Event;
import com.vju.club.entity.Task;
import com.vju.club.entity.User;
import com.vju.club.enums.ClubApplicationStatus;
import com.vju.club.repository.ClubApplicationRepository;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.DepartmentRepository;
import com.vju.club.repository.EventRepository;
import com.vju.club.repository.TaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Resolves the owning clubId, exact MailTemplateCatalog key, and rich template variables
 * from an in-app NotificationResponse so every workflow renders its tailored UI/UX template.
 */
@Component
@RequiredArgsConstructor
public class NotificationMailContextResolver {
    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter VN_DATE_TIME = DateTimeFormatter.ofPattern("HH:mm · dd/MM/yyyy");

    private final ClubApplicationRepository applicationRepository;
    private final EventRepository eventRepository;
    private final TaskRepository taskRepository;
    private final DepartmentRepository departmentRepository;
    private final ClubRepository clubRepository;

    @Value("${app.public-frontend-url:}")
    private String publicFrontendUrl = "";

    @Value("${app.cors.allowed-origins:}")
    private String corsAllowedOrigins = "";

    public record ResolvedMailContext(UUID clubId, String templateKey, Map<String, String> variables) {
    }

    @Transactional(readOnly = true)
    public ResolvedMailContext resolve(NotificationResponse notif, User recipient) {
        String refType = notif.referenceType() == null ? "" : notif.referenceType().trim();
        UUID refId = notif.referenceId();
        String title = safe(notif.title());
        String message = safe(notif.message());

        Map<String, String> vars = new LinkedHashMap<>();
        vars.put("fullName", recipient != null && recipient.getFullName() != null && !recipient.getFullName().isBlank()
                ? recipient.getFullName().trim() : "Thành viên VJU");
        vars.put("title", title);
        vars.put("message", message);

        return switch (refType) {
            case "CLUB_APPLICATION" -> resolveApplication(refId, title, message, vars);
            case "EVENT" -> resolveEvent(refId, title, message, vars);
            case "TASK" -> resolveTask(refId, title, message, vars);
            case "DEPARTMENT" -> resolveDepartment(refId, title, message, vars);
            case "CLUB" -> resolveClub(refId, title, message, vars);
            case "SUPPORT" -> {
                vars.put("ticketTitle", title);
                vars.put("ticketStatus", "Đã cập nhật");
                vars.put("actionUrl", buildUrl("/support"));
                yield new ResolvedMailContext(null, MailTemplateCatalog.SUPPORT_TICKET_UPDATE, vars);
            }
            default -> {
                vars.put("actionUrl", buildUrl("/notifications"));
                yield new ResolvedMailContext(null, MailTemplateCatalog.SYSTEM_ANNOUNCEMENT, vars);
            }
        };
    }

    private ResolvedMailContext resolveApplication(UUID refId, String title, String message, Map<String, String> vars) {
        ClubApplication app = refId == null ? null : applicationRepository.findById(refId).orElse(null);
        UUID clubId = app != null && app.getClub() != null ? app.getClub().getId() : null;
        if (app != null && app.getClub() != null) {
            vars.put("clubName", app.getClub().getName());
        }
        if (app != null && app.getPreferredDepartment() != null) {
            vars.put("departmentName", app.getPreferredDepartment().getName());
        }
        vars.put("actionUrl", buildUrl(refId != null ? "/applications?applicationId=" + refId : "/applications"));

        boolean isInterview = title.toLowerCase(java.util.Locale.ROOT).contains("phỏng vấn")
                || (app != null && app.getInterviewAt() != null && app.getStatus() == ClubApplicationStatus.PENDING);
        if (isInterview && app != null) {
            vars.put("interviewTime", formatTime(app.getInterviewAt()));
            vars.put("interviewLocation", safe(app.getInterviewLocation()));
            vars.put("interviewNote", safe(app.getInterviewNote()));
            vars.put("calendarUrl", buildGoogleCalendarUrl(app));
            return new ResolvedMailContext(clubId, MailTemplateCatalog.CLUB_INTERVIEW_INVITE, vars);
        }
        if (app != null && app.getStatus() == ClubApplicationStatus.APPROVED) {
            vars.put("actionUrl", buildUrl("/management"));
            return new ResolvedMailContext(clubId, MailTemplateCatalog.CLUB_APPLICATION_APPROVED, vars);
        }
        if (app != null && app.getStatus() == ClubApplicationStatus.REJECTED) {
            vars.put("reason", app.getReviewNote() != null && !app.getReviewNote().isBlank()
                    ? app.getReviewNote().trim() : message);
            vars.put("actionUrl", buildUrl("/clubs"));
            return new ResolvedMailContext(clubId, MailTemplateCatalog.CLUB_APPLICATION_REJECTED, vars);
        }
        return new ResolvedMailContext(clubId, MailTemplateCatalog.CLUB_APPLICATION_RECEIVED, vars);
    }

    private ResolvedMailContext resolveEvent(UUID refId, String title, String message, Map<String, String> vars) {
        Event event = refId == null ? null : eventRepository.findById(refId).orElse(null);
        UUID clubId = event != null && event.getClub() != null ? event.getClub().getId() : null;
        if (event != null) {
            if (event.getClub() != null) {
                vars.put("clubName", event.getClub().getName());
            }
            vars.put("eventTitle", safe(event.getTitle()));
            vars.put("eventTime", event.getStartTime() != null
                    ? formatTime(event.getStartTime())
                    : safe(event.getTentativeTimeLabel()));
            vars.put("eventLocation", safe(event.getLocation()));
        } else {
            vars.put("eventTitle", title);
        }

        boolean isCert = title.toLowerCase(java.util.Locale.ROOT).contains("chứng nhận")
                || message.toLowerCase(java.util.Locale.ROOT).contains("chứng nhận");
        if (isCert) {
            vars.put("certificateCode", extractCertificateCode(message));
            vars.put("actionUrl", buildUrl("/profile"));
            return new ResolvedMailContext(clubId, MailTemplateCatalog.CLUB_CERTIFICATE_ISSUED, vars);
        }
        vars.put("actionUrl", buildUrl("/events"));
        return new ResolvedMailContext(clubId, MailTemplateCatalog.CLUB_EVENT_REMINDER, vars);
    }

    private ResolvedMailContext resolveTask(UUID refId, String title, String message, Map<String, String> vars) {
        Task task = refId == null ? null : taskRepository.findById(refId).orElse(null);
        UUID clubId = task != null && task.getClub() != null ? task.getClub().getId() : null;
        if (task != null) {
            if (task.getClub() != null) {
                vars.put("clubName", task.getClub().getName());
            }
            vars.put("taskTitle", safe(task.getTitle()));
            vars.put("taskDeadline", formatTime(task.getDeadline()));
            vars.put("taskStatus", task.getStatus() == null ? "" : task.getStatus().name());
        } else {
            vars.put("taskTitle", title);
        }
        vars.put("actionUrl", buildUrl("/management"));
        return new ResolvedMailContext(clubId, MailTemplateCatalog.CLUB_TASK_ASSIGNED, vars);
    }

    private ResolvedMailContext resolveDepartment(UUID refId, String title, String message, Map<String, String> vars) {
        Department dept = refId == null ? null : departmentRepository.findById(refId).orElse(null);
        UUID clubId = dept != null && dept.getClub() != null ? dept.getClub().getId() : null;
        if (dept != null) {
            if (dept.getClub() != null) {
                vars.put("clubName", dept.getClub().getName());
            }
            vars.put("departmentName", safe(dept.getName()));
        }
        vars.put("actionUrl", buildUrl("/management"));
        return new ResolvedMailContext(clubId, MailTemplateCatalog.CLUB_DEPARTMENT_ASSIGNED, vars);
    }

    private ResolvedMailContext resolveClub(UUID refId, String title, String message, Map<String, String> vars) {
        Club club = refId == null ? null : clubRepository.findById(refId).orElse(null);
        UUID clubId = club == null ? null : club.getId();
        if (club != null) {
            vars.put("clubName", club.getName());
            vars.put("statusLabel", club.getStatus() == null ? "" : club.getStatus().name());
        }
        vars.put("actionUrl", buildUrl("/management"));
        String lowerTitle = title.toLowerCase(java.util.Locale.ROOT);
        if (lowerTitle.contains("trạng thái") || lowerTitle.contains("kích hoạt") || lowerTitle.contains("tạm ngưng")) {
            return new ResolvedMailContext(null, MailTemplateCatalog.CLUB_STATUS_UPDATE, vars);
        }
        return new ResolvedMailContext(clubId, MailTemplateCatalog.CLUB_BROADCAST_CAMPAIGN, vars);
    }

    private String buildUrl(String path) {
        String rawBase = publicFrontendUrl;
        if (rawBase == null || rawBase.isBlank()) {
            rawBase = corsAllowedOrigins == null || corsAllowedOrigins.isBlank()
                    ? ""
                    : corsAllowedOrigins.split(",")[0].trim();
        }
        if (rawBase.isBlank()) {
            return "";
        }
        String base = rawBase.endsWith("/") ? rawBase.substring(0, rawBase.length() - 1) : rawBase;
        return base + path;
    }

    private static String formatTime(OffsetDateTime time) {
        return time == null ? "" : time.atZoneSameInstant(VN_ZONE).format(VN_DATE_TIME);
    }

    private static String buildGoogleCalendarUrl(ClubApplication app) {
        if (app == null || app.getInterviewAt() == null) return "";
        DateTimeFormatter gcalFmt = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'");
        OffsetDateTime startUtc = app.getInterviewAt().withOffsetSameInstant(java.time.ZoneOffset.UTC);
        OffsetDateTime endUtc = startUtc.plusMinutes(30);
        String clubName = app.getClub() != null ? safe(app.getClub().getName()) : "CLB VJU";
        String title = "Phỏng vấn " + clubName;
        String details = safe(app.getInterviewNote());
        String location = safe(app.getInterviewLocation());
        return "https://calendar.google.com/calendar/render?action=TEMPLATE"
                + "&text=" + urlEncode(title)
                + "&dates=" + startUtc.format(gcalFmt) + "/" + endUtc.format(gcalFmt)
                + (location.isEmpty() ? "" : "&location=" + urlEncode(location))
                + (details.isEmpty() ? "" : "&details=" + urlEncode(details));
    }

    private static String urlEncode(String value) {
        return java.net.URLEncoder.encode(value, java.nio.charset.StandardCharsets.UTF_8);
    }

    private static String extractCertificateCode(String message) {
        if (message == null || message.isBlank()) return "";
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\\b(VJU-[A-Z0-9-]+)\\b").matcher(message);
        return m.find() ? m.group(1) : "";
    }

    private static String safe(String value) {
        return value == null ? "" : value.trim();
    }
}
