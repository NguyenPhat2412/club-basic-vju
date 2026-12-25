package com.vju.club.service.impl;

import com.vju.club.annotation.RequirePermission;
import com.vju.club.common.ApiPaths;
import com.vju.club.common.OffsetLimitRequest;
import com.vju.club.common.SupportConstants;
import com.vju.club.dto.SupportTicketDtos.AdminSupportTicketsPageResponse;
import com.vju.club.dto.SupportTicketDtos.CreateSupportTicketRequest;
import com.vju.club.dto.SupportTicketDtos.SupportTicketResponse;
import com.vju.club.dto.SupportTicketDtos.SupportTicketScreenshotResponse;
import com.vju.club.dto.SupportTicketDtos.SupportTicketSummary;
import com.vju.club.dto.SupportTicketDtos.UpdateSupportTicketRequest;
import com.vju.club.dto.record.UploadedFile;
import com.vju.club.dto.response.PageResponse;
import com.vju.club.entity.SupportTicket;
import com.vju.club.entity.User;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.SupportTicketCategory;
import com.vju.club.enums.SupportTicketSeverity;
import com.vju.club.enums.SupportTicketStatus;
import com.vju.club.error.ApiException;
import com.vju.club.repository.SupportTicketRepository;
import com.vju.club.repository.UserRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.config.RuntimeIntegrationConfig;
import com.vju.club.service.AuditService;
import com.vju.club.service.SupportTicketService;
import com.vju.club.service.TelegramAlertService;
import com.vju.club.service.TelegramAlertService.InlineButton;
import com.vju.club.storage.DocumentStorage;
import com.vju.club.storage.ImageUploads;
import org.springframework.beans.factory.annotation.Autowired;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class SupportTicketServiceImpl implements SupportTicketService {
    private static final Set<SupportTicketStatus> ACTIVE_STATUSES = Set.of(
            SupportTicketStatus.OPEN,
            SupportTicketStatus.IN_PROGRESS
    );
    private static final DateTimeFormatter CODE_MONTH_FMT = DateTimeFormatter.ofPattern("yyyyMM");
    private static final String CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final long MAX_SCREENSHOT_BYTES = 5L * 1024 * 1024;
    private static final Set<String> ALLOWED_SCREENSHOT_TYPES = Set.of(
            "image/png", "image/jpeg", "image/webp", "image/gif"
    );

    private final SupportTicketRepository ticketRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final Clock clock;

    @Autowired(required = false)
    private TelegramAlertService telegramAlertService;

    @Autowired(required = false)
    private RuntimeIntegrationConfig runtimeIntegrationConfig;

    @Autowired(required = false)
    private DocumentStorage documentStorage;

    @Autowired(required = false)
    private PermissionAuthorizationService authorizationService;

    @Override
    @Transactional
    public SupportTicketResponse createMyTicket(Actor actor, CreateSupportTicketRequest request, String userAgent) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        long activeCount = ticketRepository.countByReporter_IdAndStatusIn(actor.id(), ACTIVE_STATUSES);
        if (activeCount >= SupportConstants.MAX_OPEN_TICKETS_PER_USER) {
            throw new ApiException(HttpStatus.CONFLICT, "SUPPORT_TICKET_LIMIT_REACHED",
                    "Bạn đang có tối đa " + SupportConstants.MAX_OPEN_TICKETS_PER_USER
                            + " phiếu hỗ trợ đang chờ xử lý. Vui lòng đợi quản trị viên xử lý trước khi gửi thêm.");
        }

        User reporter = userRepository.findById(actor.id())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));

        String title = sanitizePlainText(request.title(), 5, 160, "INVALID_TITLE",
                "Tiêu đề phải từ 5 đến 160 ký tự hợp lệ");
        String description = sanitizePlainText(request.description(), 10, 3000, "INVALID_DESCRIPTION",
                "Mô tả chi tiết phải từ 10 đến 3000 ký tự hợp lệ");
        SupportTicketCategory category = parseCategory(request.category(), SupportTicketCategory.BUG);
        SupportTicketSeverity severity = parseSeverity(request.severity(), SupportTicketSeverity.MEDIUM);
        String pagePath = sanitizePagePath(request.pagePath());
        String cleanUa = sanitizeUserAgent(userAgent);
        String screenshotKey = sanitizeScreenshotStorageKey(actor.id(), request.screenshotStorageKey());
        String screenshotFileName = screenshotKey == null ? null : sanitizeScreenshotFileName(request.screenshotFileName());
        String screenshotContentType = screenshotKey == null ? null : sanitizeScreenshotContentType(request.screenshotContentType());

        OffsetDateTime now = OffsetDateTime.now(clock);
        SupportTicket ticket = new SupportTicket();
        ticket.setId(UUID.randomUUID());
        ticket.setTicketCode(generateTicketCode(now));
        ticket.setReporter(reporter);
        ticket.setCategory(category);
        ticket.setSeverity(severity);
        ticket.setStatus(SupportTicketStatus.OPEN);
        ticket.setTitle(title);
        ticket.setDescription(description);
        ticket.setPagePath(pagePath);
        ticket.setUserAgent(cleanUa);
        ticket.setScreenshotStorageKey(screenshotKey);
        ticket.setScreenshotFileName(screenshotFileName);
        ticket.setScreenshotContentType(screenshotContentType);
        ticket.setCreatedAt(now);
        ticket.setUpdatedAt(now);

        SupportTicket saved = ticketRepository.saveAndFlush(ticket);
        Map<String, Object> after = new LinkedHashMap<>();
        after.put("ticketCode", saved.getTicketCode());
        after.put("category", saved.getCategory().name());
        after.put("severity", saved.getSeverity().name());
        after.put("status", saved.getStatus().name());
        if (saved.getPagePath() != null) after.put("pagePath", saved.getPagePath());
        auditService.record(actor.id(), AuditAction.SUPPORT_TICKET_CREATED, saved.getId(), null, null, after);
        notifyTelegramNewTicket(saved);
        return toResponse(saved);
    }

    @Override
    public SupportTicketScreenshotResponse uploadScreenshot(Actor actor, MultipartFile file) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        if (documentStorage == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "STORAGE_UNAVAILABLE", "Hệ thống lưu trữ ảnh chưa sẵn sàng");
        }
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_IMAGE", "Vui lòng chọn hoặc chụp ảnh lỗi trước khi tải lên");
        }
        String originalName = file.getOriginalFilename();
        String fallbackName = (originalName == null || originalName.isBlank()) ? "screenshot.png" : originalName;
        ImageUploads.ValidatedImage img = ImageUploads.read(
                new UploadedFile(fallbackName, file::getInputStream),
                MAX_SCREENSHOT_BYTES
        );
        String storageKey = "support/" + actor.id() + "/" + UUID.randomUUID() + img.extension();
        documentStorage.put(storageKey, new ByteArrayInputStream(img.bytes()), img.bytes().length, img.contentType());
        String cleanFileName = sanitizeScreenshotFileName(fallbackName);
        if (cleanFileName == null) {
            cleanFileName = "screenshot" + img.extension();
        }
        return new SupportTicketScreenshotResponse(storageKey, cleanFileName, img.contentType(), img.bytes().length);
    }

    @Override
    @Transactional(readOnly = true)
    public StoredScreenshot openScreenshot(Actor actor, UUID ticketId) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        if (documentStorage == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "STORAGE_UNAVAILABLE", "Hệ thống lưu trữ ảnh chưa sẵn sàng");
        }
        SupportTicket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SUPPORT_TICKET_NOT_FOUND", "Support ticket not found"));
        boolean isOwner = ticket.getReporter() != null && actor.id().equals(ticket.getReporter().getId());
        boolean isStaff = authorizationService != null
                && authorizationService.hasPermission(actor, SupportConstants.PERMISSION_TICKET_VIEW, null, null);
        if (!isOwner && !isStaff) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không có quyền xem ảnh đính kèm phiếu hỗ trợ này");
        }
        String key = ticket.getScreenshotStorageKey();
        if (key == null || key.isBlank()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "SCREENSHOT_NOT_FOUND", "Phiếu hỗ trợ này không có ảnh đính kèm");
        }
        DocumentStorage.StoredObject stored = documentStorage.open(key);
        String fileName = ticket.getScreenshotFileName() != null ? ticket.getScreenshotFileName() : "screenshot.png";
        String contentType = ticket.getScreenshotContentType() != null ? ticket.getScreenshotContentType() : "image/png";
        return new StoredScreenshot(stored, fileName, contentType);
    }

    private void notifyTelegramNewTicket(SupportTicket ticket) {
        if (telegramAlertService == null || runtimeIntegrationConfig == null) return;
        var cfg = runtimeIntegrationConfig.telegram();
        if (!cfg.isActive() || !cfg.alertOnSupportTicket()) return;
        String excerpt = ticket.getDescription().length() > 350
                ? ticket.getDescription().substring(0, 350) + "…"
                : ticket.getDescription();
        String body = """
                • Mã phiếu: <code>[%s]</code> (%s · %s)
                • Người gửi: <b>%s</b> (<code>%s</code>)
                • Tiêu đề: <b>%s</b>
                • Trang: <code>%s</code>
                • Nội dung: %s
                <i>💬 Reply trực tiếp tin nhắn này để trả lời người dùng (gõ #done ở đầu để đánh dấu Đã xử lý).</i>"""
                .formatted(
                        TelegramAlertServiceImpl.escapeHtml(ticket.getTicketCode()),
                        TelegramAlertServiceImpl.escapeHtml(ticket.getSeverity().name()),
                        TelegramAlertServiceImpl.escapeHtml(ticket.getCategory().name()),
                        TelegramAlertServiceImpl.escapeHtml(ticket.getReporter().getFullName()),
                        TelegramAlertServiceImpl.escapeHtml(ticket.getReporter().getEmail()),
                        TelegramAlertServiceImpl.escapeHtml(ticket.getTitle()),
                        TelegramAlertServiceImpl.escapeHtml(ticket.getPagePath() == null ? "—" : ticket.getPagePath()),
                        TelegramAlertServiceImpl.escapeHtml(excerpt));
        String tid = ticket.getId().toString();
        List<List<InlineButton>> kb = List.of(
                List.of(new InlineButton("👀 Nhận xử lý", "tk:ip:" + tid),
                        new InlineButton("✅ Đã xử lý", "tk:rs:" + tid)),
                List.of(new InlineButton("🚫 Đóng phiếu", "tk:cl:" + tid),
                        new InlineButton("🎫 Phiếu đang mở", "menu:tickets")));
        telegramAlertService.sendInteractiveAlertAsync(
                "support-ticket:" + tid,
                "Phiếu hỗ trợ mới [" + ticket.getTicketCode() + "]",
                body,
                kb);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<SupportTicketResponse> listMyTickets(Actor actor, int offset, int limit) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        var pageable = new OffsetLimitRequest(offset, limit, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<SupportTicket> page = ticketRepository.findByReporter_IdOrderByCreatedAtDesc(actor.id(), pageable);
        List<SupportTicketResponse> items = page.getContent().stream().map(SupportTicketServiceImpl::toResponse).toList();
        return new PageResponse<>(items, page.getTotalElements(), offset, limit);
    }

    @Override
    @Transactional(readOnly = true)
    @RequirePermission(SupportConstants.PERMISSION_TICKET_VIEW)
    public AdminSupportTicketsPageResponse listAllTickets(
            Actor actor,
            String statusRaw,
            String categoryRaw,
            String severityRaw,
            String searchRaw,
            int offset,
            int limit) {
        SupportTicketStatus status = statusRaw == null || statusRaw.isBlank() ? null : parseStatus(statusRaw);
        SupportTicketCategory category = categoryRaw == null || categoryRaw.isBlank() ? null : parseCategory(categoryRaw, null);
        SupportTicketSeverity severity = severityRaw == null || severityRaw.isBlank() ? null : parseSeverity(severityRaw, null);
        String searchPattern = buildEscapedLikePattern(searchRaw);

        Specification<SupportTicket> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) predicates.add(cb.equal(root.get("status"), status));
            if (category != null) predicates.add(cb.equal(root.get("category"), category));
            if (severity != null) predicates.add(cb.equal(root.get("severity"), severity));
            if (searchPattern != null) {
                var reporterJoin = root.join("reporter");
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("ticketCode")), searchPattern, '!'),
                        cb.like(cb.lower(root.get("title")), searchPattern, '!'),
                        cb.like(cb.lower(root.get("description")), searchPattern, '!'),
                        cb.like(cb.lower(reporterJoin.get("fullName")), searchPattern, '!'),
                        cb.like(cb.lower(reporterJoin.get("email")), searchPattern, '!')
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        var pageable = new OffsetLimitRequest(offset, limit, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<SupportTicket> page = ticketRepository.findAll(spec, pageable);
        List<SupportTicketResponse> items = page.getContent().stream().map(SupportTicketServiceImpl::toResponse).toList();

        SupportTicketSummary summary = new SupportTicketSummary(
                ticketRepository.count(),
                ticketRepository.countByStatus(SupportTicketStatus.OPEN),
                ticketRepository.countByStatus(SupportTicketStatus.IN_PROGRESS),
                ticketRepository.countByStatus(SupportTicketStatus.RESOLVED),
                ticketRepository.countByStatus(SupportTicketStatus.CLOSED),
                ticketRepository.countCriticalByStatusIn(ACTIVE_STATUSES)
        );
        return new AdminSupportTicketsPageResponse(items, page.getTotalElements(), offset, limit, summary);
    }

    @Override
    @Transactional
    @RequirePermission(SupportConstants.PERMISSION_TICKET_MANAGE)
    public SupportTicketResponse updateTicket(Actor actor, UUID ticketId, UpdateSupportTicketRequest request) {
        SupportTicket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SUPPORT_TICKET_NOT_FOUND", "Support ticket not found"));

        Map<String, Object> before = new LinkedHashMap<>();
        before.put("status", ticket.getStatus().name());
        before.put("severity", ticket.getSeverity().name());
        before.put("adminNote", ticket.getAdminNote());

        OffsetDateTime now = OffsetDateTime.now(clock);
        if (request.status() != null && !request.status().isBlank()) {
            SupportTicketStatus nextStatus = parseStatus(request.status());
            ticket.setStatus(nextStatus);
            if (nextStatus == SupportTicketStatus.RESOLVED || nextStatus == SupportTicketStatus.CLOSED) {
                User resolver = userRepository.findById(actor.id()).orElse(null);
                ticket.setResolvedBy(resolver);
                ticket.setResolvedAt(now);
            } else {
                ticket.setResolvedBy(null);
                ticket.setResolvedAt(null);
            }
        }
        if (request.severity() != null && !request.severity().isBlank()) {
            ticket.setSeverity(parseSeverity(request.severity(), null));
        }
        if (request.adminNote() != null) {
            String cleaned = stripControlChars(request.adminNote()).trim();
            if (cleaned.length() > 2000) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ADMIN_NOTE", "Admin note exceeds 2000 characters");
            }
            ticket.setAdminNote(cleaned.isEmpty() ? null : cleaned);
        }
        ticket.setUpdatedAt(now);

        SupportTicket saved = ticketRepository.saveAndFlush(ticket);
        Map<String, Object> after = new LinkedHashMap<>();
        after.put("ticketCode", saved.getTicketCode());
        after.put("status", saved.getStatus().name());
        after.put("severity", saved.getSeverity().name());
        after.put("adminNote", saved.getAdminNote());
        auditService.record(actor.id(), AuditAction.SUPPORT_TICKET_UPDATED, saved.getId(), null, before, after);
        return toResponse(saved);
    }

    public static String sanitizePagePath(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String stripped = stripControlChars(raw).trim();
        if (stripped.isEmpty()) return null;
        if (stripped.length() > 300) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PAGE_PATH", "Page path exceeds 300 characters");
        }
        String lower = stripped.toLowerCase(Locale.ROOT);
        if (!stripped.startsWith("/") || stripped.startsWith("//")
                || lower.contains("javascript:") || lower.contains("data:") || lower.contains("vbscript:")
                || stripped.contains("<") || stripped.contains(">") || stripped.contains("\"")
                || stripped.contains("'") || stripped.chars().anyMatch(Character::isWhitespace)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PAGE_PATH",
                    "Đường dẫn trang báo lỗi phải là đường dẫn nội bộ hợp lệ bắt đầu bằng /");
        }
        return stripped;
    }

    private static String sanitizePlainText(String raw, int minLen, int maxLen, String code, String message) {
        if (raw == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, code, message);
        }
        String cleaned = stripControlChars(raw).trim();
        if (cleaned.length() < minLen || cleaned.length() > maxLen) {
            throw new ApiException(HttpStatus.BAD_REQUEST, code, message);
        }
        return cleaned;
    }

    private static String stripControlChars(String raw) {
        StringBuilder sb = new StringBuilder(raw.length());
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            if (c == '\n' || c == '\r' || c == '\t' || (c >= 0x20 && c != 0x7F)) {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    private static String sanitizeUserAgent(String ua) {
        if (ua == null || ua.isBlank()) return null;
        String cleaned = stripControlChars(ua).replaceAll("[\\r\\n]+", " ").trim();
        if (cleaned.isEmpty()) return null;
        return cleaned.length() > 300 ? cleaned.substring(0, 300) : cleaned;
    }

    private static SupportTicketCategory parseCategory(String raw, SupportTicketCategory fallback) {
        if (raw == null || raw.isBlank()) {
            if (fallback != null) return fallback;
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CATEGORY", "Invalid ticket category");
        }
        try {
            return SupportTicketCategory.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CATEGORY", "Invalid ticket category");
        }
    }

    private static SupportTicketSeverity parseSeverity(String raw, SupportTicketSeverity fallback) {
        if (raw == null || raw.isBlank()) {
            if (fallback != null) return fallback;
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SEVERITY", "Invalid ticket severity");
        }
        try {
            return SupportTicketSeverity.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SEVERITY", "Invalid ticket severity");
        }
    }

    private static SupportTicketStatus parseStatus(String raw) {
        try {
            return SupportTicketStatus.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STATUS", "Invalid ticket status");
        }
    }

    private static String buildEscapedLikePattern(String search) {
        if (search == null || search.isBlank()) return null;
        String escaped = stripControlChars(search).trim().toLowerCase(Locale.ROOT)
                .replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_");
        return escaped.isEmpty() ? null : "%" + escaped + "%";
    }

    private static String generateTicketCode(OffsetDateTime now) {
        StringBuilder suffix = new StringBuilder(5);
        for (int i = 0; i < 5; i++) {
            suffix.append(CODE_ALPHABET.charAt(RANDOM.nextInt(CODE_ALPHABET.length())));
        }
        return "SUP-" + CODE_MONTH_FMT.format(now) + "-" + suffix;
    }

    public static String sanitizeScreenshotStorageKey(UUID actorId, String raw) {
        if (raw == null || raw.isBlank()) return null;
        String trimmed = raw.trim();
        String expectedPrefix = "support/" + actorId + "/";
        if (trimmed.length() > 512
                || !trimmed.startsWith(expectedPrefix)
                || trimmed.contains("..")
                || trimmed.contains("\\")
                || trimmed.chars().anyMatch(c -> c < 0x20 || c == 0x7F || Character.isWhitespace(c))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SCREENSHOT_KEY",
                    "Mã ảnh đính kèm không hợp lệ hoặc không thuộc phiên làm việc hiện tại");
        }
        String suffix = trimmed.substring(expectedPrefix.length());
        if (suffix.isEmpty() || suffix.contains("/")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SCREENSHOT_KEY",
                    "Mã ảnh đính kèm không hợp lệ");
        }
        return trimmed;
    }

    private static String sanitizeScreenshotFileName(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String cleaned = stripControlChars(raw).replace('\\', '/');
        int slash = cleaned.lastIndexOf('/');
        if (slash >= 0) cleaned = cleaned.substring(slash + 1);
        cleaned = cleaned.trim();
        if (cleaned.isEmpty()) return null;
        return cleaned.length() > 255 ? cleaned.substring(0, 255) : cleaned;
    }

    private static String sanitizeScreenshotContentType(String raw) {
        if (raw == null || raw.isBlank()) return "image/png";
        String lower = raw.trim().toLowerCase(Locale.ROOT);
        if (!ALLOWED_SCREENSHOT_TYPES.contains(lower)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_IMAGE_TYPE",
                    "Định dạng ảnh chụp không hợp lệ");
        }
        return lower;
    }

    private static SupportTicketResponse toResponse(SupportTicket t) {
        User reporter = t.getReporter();
        User resolver = t.getResolvedBy();
        boolean hasScreenshot = t.getScreenshotStorageKey() != null && !t.getScreenshotStorageKey().isBlank();
        return new SupportTicketResponse(
                t.getId(),
                t.getTicketCode(),
                reporter != null ? reporter.getId() : null,
                reporter != null ? reporter.getFullName() : null,
                reporter != null ? reporter.getEmail() : null,
                reporter != null ? reporter.getStudentCode() : null,
                t.getCategory().name(),
                t.getSeverity().name(),
                t.getStatus().name(),
                t.getTitle(),
                t.getDescription(),
                t.getPagePath(),
                hasScreenshot,
                hasScreenshot ? t.getScreenshotFileName() : null,
                hasScreenshot ? ApiPaths.API_V1 + "/support/tickets/" + t.getId() + "/screenshot" : null,
                t.getAdminNote(),
                resolver != null ? resolver.getId() : null,
                resolver != null ? resolver.getFullName() : null,
                t.getResolvedAt(),
                t.getCreatedAt(),
                t.getUpdatedAt()
        );
    }
}
