package com.vju.club.service.impl;

import com.vju.club.common.ApiPaths;
import com.vju.club.dto.record.UploadedFile;
import com.vju.club.dto.request.CreateFinanceTransactionRequest;
import com.vju.club.dto.request.UpdateFinanceStatusRequest;
import com.vju.club.dto.response.ClubFinanceSummaryResponse;
import com.vju.club.dto.response.ClubFinanceTransactionResponse;
import com.vju.club.dto.response.FinanceReceiptUploadResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.ClubFinanceTransaction;
import com.vju.club.entity.Event;
import com.vju.club.entity.User;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.ClubStatus;
import com.vju.club.enums.FinanceTransactionStatus;
import com.vju.club.enums.FinanceTransactionType;
import com.vju.club.error.ApiException;
import com.vju.club.repository.ClubFinanceTransactionRepository;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.EventRepository;
import com.vju.club.repository.UserRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.AuditService;
import com.vju.club.service.ClubFinanceService;
import com.vju.club.storage.DocumentStorage;
import com.vju.club.storage.ImageUploads;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.net.URI;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ClubFinanceServiceImpl implements ClubFinanceService {
    public static final String PERMISSION_VIEW = "finance.view";
    public static final String PERMISSION_MANAGE = "finance.manage";
    private static final long MAX_RECEIPT_BYTES = 5L * 1024 * 1024;
    private static final Set<String> ALLOWED_RECEIPT_TYPES = Set.of(
            "image/png", "image/jpeg", "image/webp", "image/gif"
    );

    private final ClubFinanceTransactionRepository transactionRepository;
    private final ClubRepository clubRepository;
    private final EventRepository eventRepository;
    private final UserRepository userRepository;
    private final PermissionAuthorizationService authorizationService;
    private final AuditService auditService;
    @Autowired(required = false)
    private com.vju.club.repository.EventCoHostRepository eventCoHostRepository;
    @Autowired(required = false)
    private DocumentStorage documentStorage;

    @Override
    @Transactional(readOnly = true)
    public ClubFinanceSummaryResponse list(
            Actor actor,
            UUID clubId,
            FinanceTransactionType txType,
            FinanceTransactionStatus status,
            UUID eventId,
            String search
    ) {
        if (!authorizationService.hasPermission(actor, PERMISSION_VIEW, clubId, null)
                && !authorizationService.hasPermission(actor, PERMISSION_MANAGE, clubId, null)) {
            authorizationService.require(actor, PERMISSION_VIEW, clubId, null);
        }
        requireClub(clubId);

        List<ClubFinanceTransaction> allRows = transactionRepository.findByClub_IdOrderByOccurredAtDescCreatedAtDesc(clubId);

        long totalIncomeVnd = 0L;
        long totalExpenseVnd = 0L;
        long pendingCount = 0L;
        for (ClubFinanceTransaction tx : allRows) {
            if (tx.getStatus() == FinanceTransactionStatus.APPROVED) {
                if (tx.getTxType() == FinanceTransactionType.INCOME) {
                    totalIncomeVnd += tx.getAmountVnd();
                } else if (tx.getTxType() == FinanceTransactionType.EXPENSE) {
                    totalExpenseVnd += tx.getAmountVnd();
                }
            } else if (tx.getStatus() == FinanceTransactionStatus.PENDING) {
                pendingCount++;
            }
        }

        String normalizedSearch = search == null ? "" : search.strip().toLowerCase(Locale.ROOT);
        List<ClubFinanceTransactionResponse> filtered = allRows.stream()
                .filter(tx -> txType == null || tx.getTxType() == txType)
                .filter(tx -> status == null || tx.getStatus() == status)
                .filter(tx -> eventId == null || (tx.getEvent() != null && eventId.equals(tx.getEvent().getId())))
                .filter(tx -> normalizedSearch.isEmpty() || matchesSearch(tx, normalizedSearch))
                .map(this::toResponse)
                .toList();

        return new ClubFinanceSummaryResponse(
                totalIncomeVnd,
                totalExpenseVnd,
                totalIncomeVnd - totalExpenseVnd,
                pendingCount,
                filtered
        );
    }

    @Override
    @Transactional
    public ClubFinanceTransactionResponse create(Actor actor, UUID clubId, CreateFinanceTransactionRequest request) {
        authorizationService.require(actor, PERMISSION_MANAGE, clubId, null);
        Club club = requireClub(clubId);
        if (club.getStatus() != ClubStatus.ACTIVE) {
            throw new ApiException(HttpStatus.CONFLICT, "CLUB_INACTIVE", "Câu lạc bộ đang ngừng hoạt động.");
        }
        if (request.amountVnd() == null || request.amountVnd() <= 0 || request.amountVnd() > 10_000_000_000L) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AMOUNT", "Số tiền giao dịch phải từ 1 đến 10 tỷ VNĐ.");
        }
        String title = request.title() == null ? "" : request.title().strip();
        String category = request.category() == null ? "" : request.category().strip().toUpperCase(Locale.ROOT);
        if (title.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TITLE", "Tiêu đề giao dịch không được để trống.");
        }
        if (category.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CATEGORY", "Danh mục giao dịch không được để trống.");
        }

        String receiptUrl = normalizeReceiptUrl(request.receiptUrl());
        String receiptStorageKey = sanitizeReceiptStorageKey(clubId, request.receiptStorageKey());
        String receiptFileName = receiptStorageKey == null ? null : sanitizeReceiptFileName(request.receiptFileName());
        String receiptContentType = receiptStorageKey == null ? null : sanitizeReceiptContentType(request.receiptContentType());
        Event event = resolveEvent(clubId, request.eventId());
        User recorder = userRepository.findById(actor.id())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Không tìm thấy người ghi nhận."));

        FinanceTransactionStatus initialStatus = request.status() == null
                ? FinanceTransactionStatus.APPROVED
                : request.status();
        if (initialStatus == FinanceTransactionStatus.REJECTED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STATUS", "Không thể tạo mới giao dịch ở trạng thái Từ chối.");
        }

        ClubFinanceTransaction tx = new ClubFinanceTransaction();
        tx.setClub(club);
        tx.setEvent(event);
        tx.setTxType(request.txType());
        tx.setCategory(category);
        tx.setTitle(title);
        tx.setAmountVnd(request.amountVnd());
        tx.setOccurredAt(request.occurredAt() != null ? request.occurredAt() : OffsetDateTime.now());
        tx.setStatus(initialStatus);
        tx.setNote(blankToNull(request.note()));
        tx.setReceiptUrl(receiptUrl);
        tx.setReceiptStorageKey(receiptStorageKey);
        tx.setReceiptFileName(receiptFileName);
        tx.setReceiptContentType(receiptContentType);
        tx.setRecordedBy(recorder);
        tx.setApprovedBy(initialStatus == FinanceTransactionStatus.APPROVED ? recorder : null);
        tx.setCampaignContribution(Boolean.TRUE.equals(request.isCampaignContribution())
                && event != null
                && request.txType() == FinanceTransactionType.INCOME);

        ClubFinanceTransaction saved = transactionRepository.saveAndFlush(tx);
        auditService.record(actor.id(), AuditAction.CLUB_UPDATED, saved.getId(), clubId, null, snapshot(saved));
        return toResponse(saved);
    }

    @Override
    public FinanceReceiptUploadResponse uploadReceipt(Actor actor, UUID clubId, MultipartFile file) {
        authorizationService.require(actor, PERMISSION_MANAGE, clubId, null);
        Club club = requireClub(clubId);
        if (club.getStatus() != ClubStatus.ACTIVE) {
            throw new ApiException(HttpStatus.CONFLICT, "CLUB_INACTIVE", "Câu lạc bộ đang ngừng hoạt động.");
        }
        if (documentStorage == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "STORAGE_UNAVAILABLE", "Hệ thống lưu trữ ảnh chưa sẵn sàng.");
        }
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_IMAGE", "Vui lòng chọn ảnh hoá đơn/chứng từ để tải lên.");
        }
        String rawName = file.getOriginalFilename();
        String fallbackName = (rawName == null || rawName.isBlank()) ? "receipt.png" : rawName;
        ImageUploads.ValidatedImage img = ImageUploads.read(
                new UploadedFile(fallbackName, file::getInputStream),
                MAX_RECEIPT_BYTES
        );
        String key = "finance/" + clubId + "/" + UUID.randomUUID() + img.extension();
        documentStorage.put(key, new ByteArrayInputStream(img.bytes()), img.bytes().length, img.contentType());
        String cleanName = sanitizeReceiptFileName(fallbackName);
        if (cleanName == null) cleanName = "receipt" + img.extension();
        return new FinanceReceiptUploadResponse(key, cleanName, img.contentType(), img.bytes().length);
    }

    @Override
    @Transactional(readOnly = true)
    public StoredReceipt openReceipt(Actor actor, UUID clubId, UUID txId) {
        if (!authorizationService.hasPermission(actor, PERMISSION_VIEW, clubId, null)
                && !authorizationService.hasPermission(actor, PERMISSION_MANAGE, clubId, null)) {
            authorizationService.require(actor, PERMISSION_VIEW, clubId, null);
        }
        if (documentStorage == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "STORAGE_UNAVAILABLE", "Hệ thống lưu trữ ảnh chưa sẵn sàng.");
        }
        ClubFinanceTransaction tx = transactionRepository.findByIdAndClub_Id(txId, clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "FINANCE_TX_NOT_FOUND", "Không tìm thấy giao dịch thu chi."));
        String key = tx.getReceiptStorageKey();
        if (key == null || key.isBlank()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "RECEIPT_NOT_FOUND", "Giao dịch này chưa có ảnh chứng từ đính kèm.");
        }
        DocumentStorage.StoredObject stored = documentStorage.open(key);
        String fileName = tx.getReceiptFileName() != null ? tx.getReceiptFileName() : "receipt.png";
        String contentType = tx.getReceiptContentType() != null ? tx.getReceiptContentType() : "image/png";
        return new StoredReceipt(stored, fileName, contentType);
    }

    @Override
    @Transactional
    public ClubFinanceTransactionResponse updateStatus(Actor actor, UUID clubId, UUID txId, UpdateFinanceStatusRequest request) {
        authorizationService.require(actor, PERMISSION_MANAGE, clubId, null);
        ClubFinanceTransaction tx = transactionRepository.findByIdAndClub_Id(txId, clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "FINANCE_TX_NOT_FOUND", "Không tìm thấy giao dịch thu chi."));

        Map<String, Object> before = snapshot(tx);
        tx.setStatus(request.status());
        if (request.note() != null) {
            tx.setNote(blankToNull(request.note()));
        }
        if (request.status() == FinanceTransactionStatus.APPROVED) {
            User approver = userRepository.findById(actor.id())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Không tìm thấy người duyệt."));
            tx.setApprovedBy(approver);
        } else {
            tx.setApprovedBy(null);
        }

        ClubFinanceTransaction saved = transactionRepository.saveAndFlush(tx);
        auditService.recordChange(actor.id(), AuditAction.CLUB_UPDATED, saved.getId(), clubId, before, snapshot(saved));
        return toResponse(saved);
    }

    @Override
    @Transactional
    public void delete(Actor actor, UUID clubId, UUID txId) {
        authorizationService.require(actor, PERMISSION_MANAGE, clubId, null);
        ClubFinanceTransaction tx = transactionRepository.findByIdAndClub_Id(txId, clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "FINANCE_TX_NOT_FOUND", "Không tìm thấy giao dịch thu chi."));
        Map<String, Object> before = snapshot(tx);
        transactionRepository.delete(tx);
        transactionRepository.flush();
        auditService.record(actor.id(), AuditAction.CLUB_UPDATED, txId, clubId, before, null);
    }

    private Club requireClub(UUID clubId) {
        return clubRepository.findById(clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CLUB_NOT_FOUND", "Không tìm thấy câu lạc bộ."));
    }

    private Event resolveEvent(UUID clubId, UUID eventId) {
        if (eventId == null) {
            return null;
        }
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "EVENT_NOT_FOUND", "Không tìm thấy sự kiện liên kết."));
        boolean belongsToClub = event.getClub() != null && clubId.equals(event.getClub().getId());
        boolean isAcceptedCoHost = eventCoHostRepository != null
                && eventCoHostRepository.existsByEventIdAndClubIdAndStatus(
                eventId, clubId, com.vju.club.enums.CoHostStatus.ACCEPTED);
        if (!belongsToClub && !isAcceptedCoHost) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EVENT_CLUB_MISMATCH",
                    "Sự kiện không thuộc câu lạc bộ này hoặc CLB chưa xác nhận đồng tổ chức.");
        }
        return event;
    }

    private String normalizeReceiptUrl(String raw) {
        String value = blankToNull(raw);
        if (value == null) {
            return null;
        }
        try {
            URI uri = URI.create(value);
            String scheme = uri.getScheme();
            if (scheme == null || (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https"))) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RECEIPT_URL", "Đường dẫn chứng từ phải bắt đầu bằng http:// hoặc https://.");
            }
            return value;
        } catch (IllegalArgumentException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RECEIPT_URL", "Đường dẫn chứng từ không hợp lệ.");
        }
    }

    private boolean matchesSearch(ClubFinanceTransaction tx, String needle) {
        return containsIgnoreCase(tx.getTitle(), needle)
                || containsIgnoreCase(tx.getCategory(), needle)
                || containsIgnoreCase(tx.getNote(), needle)
                || (tx.getEvent() != null && containsIgnoreCase(tx.getEvent().getTitle(), needle));
    }

    private boolean containsIgnoreCase(String value, String needle) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(needle);
    }

    private String blankToNull(String value) {
        if (value == null) return null;
        String stripped = value.strip();
        return stripped.isEmpty() ? null : stripped;
    }

    public static String sanitizeReceiptStorageKey(UUID clubId, String raw) {
        if (raw == null || raw.isBlank()) return null;
        String trimmed = raw.trim();
        String expectedPrefix = "finance/" + clubId + "/";
        if (trimmed.length() > 512
                || !trimmed.startsWith(expectedPrefix)
                || trimmed.contains("..")
                || trimmed.contains("\\")
                || trimmed.chars().anyMatch(c -> c < 0x20 || c == 0x7F || Character.isWhitespace(c))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RECEIPT_KEY",
                    "Mã ảnh chứng từ không hợp lệ hoặc không thuộc câu lạc bộ này.");
        }
        String suffix = trimmed.substring(expectedPrefix.length());
        if (suffix.isEmpty() || suffix.contains("/")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RECEIPT_KEY", "Mã ảnh chứng từ không hợp lệ.");
        }
        return trimmed;
    }

    private static String sanitizeReceiptFileName(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String cleaned = raw.replace('\\', '/');
        int slash = cleaned.lastIndexOf('/');
        if (slash >= 0) cleaned = cleaned.substring(slash + 1);
        cleaned = cleaned.replaceAll("[\\x00-\\x1F\\x7F]", "").trim();
        if (cleaned.isEmpty()) return null;
        return cleaned.length() > 255 ? cleaned.substring(0, 255) : cleaned;
    }

    private static String sanitizeReceiptContentType(String raw) {
        if (raw == null || raw.isBlank()) return "image/png";
        String lower = raw.trim().toLowerCase(Locale.ROOT);
        if (!ALLOWED_RECEIPT_TYPES.contains(lower)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_IMAGE_TYPE", "Định dạng ảnh chứng từ không hợp lệ.");
        }
        return lower;
    }

    private ClubFinanceTransactionResponse toResponse(ClubFinanceTransaction tx) {
        boolean hasReceiptFile = tx.getReceiptStorageKey() != null && !tx.getReceiptStorageKey().isBlank();
        return new ClubFinanceTransactionResponse(
                tx.getId(),
                tx.getClub().getId(),
                tx.getEvent() != null ? tx.getEvent().getId() : null,
                tx.getEvent() != null ? tx.getEvent().getTitle() : null,
                tx.getTxType().name(),
                tx.getCategory(),
                tx.getTitle(),
                tx.getAmountVnd(),
                tx.getOccurredAt(),
                tx.getStatus().name(),
                tx.getNote(),
                tx.getReceiptUrl(),
                tx.getRecordedBy().getId(),
                tx.getRecordedBy().getFullName(),
                tx.getApprovedBy() != null ? tx.getApprovedBy().getId() : null,
                tx.getApprovedBy() != null ? tx.getApprovedBy().getFullName() : null,
                tx.getCreatedAt(),
                tx.getUpdatedAt(),
                tx.isCampaignContribution(),
                hasReceiptFile,
                hasReceiptFile ? tx.getReceiptFileName() : null,
                hasReceiptFile ? ApiPaths.API_V1 + "/clubs/" + tx.getClub().getId() + "/finance/" + tx.getId() + "/receipt" : null
        );
    }

    private Map<String, Object> snapshot(ClubFinanceTransaction tx) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("entity", "club_finance_transaction");
        map.put("txType", tx.getTxType().name());
        map.put("category", tx.getCategory());
        map.put("title", tx.getTitle());
        map.put("amountVnd", tx.getAmountVnd());
        map.put("status", tx.getStatus().name());
        map.put("eventId", tx.getEvent() != null ? tx.getEvent().getId() : null);
        return map;
    }
}
