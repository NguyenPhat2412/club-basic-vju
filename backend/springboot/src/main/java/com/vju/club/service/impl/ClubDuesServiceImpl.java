package com.vju.club.service.impl;

import com.vju.club.dto.request.CreateDuesCycleRequest;
import com.vju.club.dto.response.ClubDuesCycleResponse;
import com.vju.club.dto.response.ClubDuesPaymentResponse;
import com.vju.club.dto.response.DuesRemindResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.ClubDuesCycle;
import com.vju.club.entity.ClubDuesPayment;
import com.vju.club.entity.ClubFinanceTransaction;
import com.vju.club.entity.Membership;
import com.vju.club.entity.User;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.ClubStatus;
import com.vju.club.enums.FinanceTransactionStatus;
import com.vju.club.enums.FinanceTransactionType;
import com.vju.club.enums.MembershipStatus;
import com.vju.club.error.ApiException;
import com.vju.club.repository.ClubDuesCycleRepository;
import com.vju.club.repository.ClubDuesPaymentRepository;
import com.vju.club.repository.ClubFinanceTransactionRepository;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.MembershipRepository;
import com.vju.club.repository.UserRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.AuditService;
import com.vju.club.service.ClubDuesService;
import com.vju.club.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.NumberFormat;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ClubDuesServiceImpl implements ClubDuesService {
    private static final String DUES_LEDGER_CATEGORY = "MEMBERSHIP_FEE";
    private static final DateTimeFormatter VN_DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final ClubDuesCycleRepository cycleRepository;
    private final ClubDuesPaymentRepository paymentRepository;
    private final ClubRepository clubRepository;
    private final MembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final ClubFinanceTransactionRepository financeTransactionRepository;
    private final PermissionAuthorizationService authorizationService;
    private final NotificationService notificationService;
    private final AuditService auditService;

    @Override
    @Transactional(readOnly = true)
    public List<ClubDuesCycleResponse> listCycles(Actor actor, UUID clubId) {
        requireViewPermission(actor, clubId);
        requireClub(clubId);

        List<ClubDuesCycle> cycles = cycleRepository.findByClub_IdOrderByCreatedAtDesc(clubId);
        Map<UUID, ClubDuesPaymentRepository.CycleStatsProjection> statsByCycle = paymentRepository
                .summarizeByClubId(clubId)
                .stream()
                .collect(Collectors.toMap(ClubDuesPaymentRepository.CycleStatsProjection::getCycleId, s -> s));

        return cycles.stream()
                .map(cycle -> {
                    ClubDuesPaymentRepository.CycleStatsProjection stats = statsByCycle.get(cycle.getId());
                    long total = stats != null ? stats.getTotalMembers() : 0L;
                    long paid = stats != null ? stats.getPaidCount() : 0L;
                    long collected = stats != null ? stats.getTotalCollected() : 0L;
                    return toCycleResponse(cycle, total, paid, collected);
                })
                .toList();
    }

    @Override
    @Transactional
    public ClubDuesCycleResponse createCycle(Actor actor, UUID clubId, CreateDuesCycleRequest request) {
        authorizationService.require(actor, ClubFinanceServiceImpl.PERMISSION_MANAGE, clubId, null);
        Club club = requireClub(clubId);
        if (club.getStatus() != ClubStatus.ACTIVE) {
            throw new ApiException(HttpStatus.CONFLICT, "CLUB_INACTIVE", "Câu lạc bộ đang ngừng hoạt động.");
        }

        String title = request.title() == null ? "" : request.title().strip();
        if (title.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TITLE", "Tên đợt thu quỹ không được để trống.");
        }
        if (request.amount() == null || request.amount() < 1000L || request.amount() > 50_000_000L) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AMOUNT", "Số tiền đóng quỹ phải từ 1.000 đến 50.000.000 VNĐ.");
        }

        ClubDuesCycle cycle = new ClubDuesCycle();
        cycle.setClub(club);
        cycle.setTitle(title);
        cycle.setAmount(request.amount());
        cycle.setDueDate(request.dueDate());
        cycle.setNote(blankToNull(request.note()));
        cycle.setStatus(ClubDuesCycle.STATUS_OPEN);
        ClubDuesCycle savedCycle = cycleRepository.saveAndFlush(cycle);

        List<Membership> activeMembers = membershipRepository.findByClub_IdAndStatusOrderByJoinedAtAsc(
                clubId,
                MembershipStatus.ACTIVE
        );
        List<ClubDuesPayment> payments = activeMembers.stream()
                .filter(m -> m.getUser() != null)
                .map(m -> {
                    ClubDuesPayment payment = new ClubDuesPayment();
                    payment.setCycle(savedCycle);
                    payment.setClubId(clubId);
                    payment.setMembership(m);
                    payment.setUser(m.getUser());
                    payment.setAmount(savedCycle.getAmount());
                    payment.setStatus(ClubDuesPayment.STATUS_UNPAID);
                    return payment;
                })
                .toList();

        if (!payments.isEmpty()) {
            paymentRepository.saveAllAndFlush(payments);
        }

        auditService.record(
                actor.id(),
                AuditAction.CLUB_DUES_CYCLE_CREATED,
                savedCycle.getId(),
                clubId,
                null,
                cycleSnapshot(savedCycle, payments.size())
        );

        return toCycleResponse(savedCycle, payments.size(), 0L, 0L);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ClubDuesPaymentResponse> listPayments(Actor actor, UUID clubId, UUID cycleId) {
        requireViewPermission(actor, clubId);
        requireClub(clubId);
        requireCycle(clubId, cycleId);

        return paymentRepository.findByCycle_IdAndClubId(cycleId, clubId).stream()
                .sorted(Comparator
                        .comparing(ClubDuesPayment::getStatus, Comparator.reverseOrder())
                        .thenComparing(p -> safeName(p.getUser()), String.CASE_INSENSITIVE_ORDER))
                .map(this::toPaymentResponse)
                .toList();
    }

    @Override
    @Transactional
    public ClubDuesPaymentResponse markPaid(Actor actor, UUID clubId, UUID cycleId, UUID paymentId) {
        authorizationService.require(actor, ClubFinanceServiceImpl.PERMISSION_MANAGE, clubId, null);
        Club club = requireClub(clubId);
        if (club.getStatus() != ClubStatus.ACTIVE) {
            throw new ApiException(HttpStatus.CONFLICT, "CLUB_INACTIVE", "Câu lạc bộ đang ngừng hoạt động.");
        }
        ClubDuesCycle cycle = requireCycle(clubId, cycleId);
        ClubDuesPayment payment = paymentRepository.findByIdAndCycle_IdAndClubId(paymentId, cycleId, clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DUES_PAYMENT_NOT_FOUND", "Không tìm thấy khoản đóng quỹ của thành viên."));

        if (ClubDuesPayment.STATUS_PAID.equals(payment.getStatus())) {
            return toPaymentResponse(payment);
        }

        User recorder = userRepository.findById(actor.id())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Không tìm thấy người ghi nhận."));

        OffsetDateTime now = OffsetDateTime.now();
        Map<String, Object> before = paymentSnapshot(payment);

        ClubFinanceTransaction tx = new ClubFinanceTransaction();
        tx.setClub(club);
        tx.setEvent(null);
        tx.setTxType(FinanceTransactionType.INCOME);
        tx.setCategory(DUES_LEDGER_CATEGORY);
        tx.setTitle(fit("Thu quỹ: " + cycle.getTitle() + " - " + safeName(payment.getUser()), 200));
        tx.setAmountVnd(payment.getAmount());
        tx.setOccurredAt(now);
        tx.setStatus(FinanceTransactionStatus.APPROVED);
        tx.setNote(fit("Tự động ghi nhận từ đợt thu quỹ \"" + cycle.getTitle() + "\"", 1000));
        tx.setRecordedBy(recorder);
        tx.setApprovedBy(recorder);
        tx.setCampaignContribution(false);
        ClubFinanceTransaction savedTx = financeTransactionRepository.saveAndFlush(tx);

        payment.setStatus(ClubDuesPayment.STATUS_PAID);
        payment.setPaidAt(now);
        payment.setMarkedBy(actor.id());
        payment.setFinanceTransactionId(savedTx.getId());
        ClubDuesPayment savedPayment = paymentRepository.saveAndFlush(payment);

        if (payment.getUser() != null && payment.getUser().getAnonymizedAt() == null) {
            String msg = "CLB " + club.getName() + " đã xác nhận bạn đã đóng "
                    + formatVnd(payment.getAmount()) + " cho đợt \"" + cycle.getTitle() + "\".";
            notificationService.create(
                    payment.getUser().getId(),
                    "Đã xác nhận đóng quỹ CLB",
                    msg,
                    "CLUB",
                    clubId,
                    "CLUB_DUES_PAID:" + savedPayment.getId()
            );
        }

        auditService.recordChange(
                actor.id(),
                AuditAction.CLUB_DUES_PAYMENT_MARKED_PAID,
                savedPayment.getId(),
                clubId,
                before,
                paymentSnapshot(savedPayment)
        );

        return toPaymentResponse(savedPayment);
    }

    @Override
    @Transactional
    public DuesRemindResponse remindUnpaid(Actor actor, UUID clubId, UUID cycleId) {
        authorizationService.require(actor, ClubFinanceServiceImpl.PERMISSION_MANAGE, clubId, null);
        Club club = requireClub(clubId);
        ClubDuesCycle cycle = requireCycle(clubId, cycleId);

        List<ClubDuesPayment> unpaid = paymentRepository.findByCycle_IdAndClubIdAndStatus(
                cycleId,
                clubId,
                ClubDuesPayment.STATUS_UNPAID
        );
        if (unpaid.isEmpty()) {
            return new DuesRemindResponse(cycleId, 0);
        }

        OffsetDateTime now = OffsetDateTime.now();
        String dueSuffix = cycle.getDueDate() != null
                ? " (hạn đóng: " + VN_DATE.format(cycle.getDueDate()) + ")"
                : "";
        int reminded = 0;

        for (ClubDuesPayment payment : unpaid) {
            if (payment.getUser() == null || payment.getUser().getAnonymizedAt() != null) {
                continue;
            }
            String message = "CLB " + club.getName() + " nhắc bạn hoàn thành khoản quỹ \""
                    + cycle.getTitle() + "\" với số tiền " + formatVnd(payment.getAmount())
                    + dueSuffix + ".";
            notificationService.create(
                    payment.getUser().getId(),
                    "Nhắc đóng quỹ CLB",
                    message,
                    "CLUB",
                    clubId,
                    null
            );
            payment.setRemindedAt(now);
            reminded++;
        }

        paymentRepository.saveAllAndFlush(unpaid);
        return new DuesRemindResponse(cycleId, reminded);
    }

    private void requireViewPermission(Actor actor, UUID clubId) {
        if (!authorizationService.hasPermission(actor, ClubFinanceServiceImpl.PERMISSION_VIEW, clubId, null)
                && !authorizationService.hasPermission(actor, ClubFinanceServiceImpl.PERMISSION_MANAGE, clubId, null)) {
            authorizationService.require(actor, ClubFinanceServiceImpl.PERMISSION_VIEW, clubId, null);
        }
    }

    private Club requireClub(UUID clubId) {
        return clubRepository.findById(clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CLUB_NOT_FOUND", "Không tìm thấy câu lạc bộ."));
    }

    private ClubDuesCycle requireCycle(UUID clubId, UUID cycleId) {
        return cycleRepository.findByIdAndClub_Id(cycleId, clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DUES_CYCLE_NOT_FOUND", "Không tìm thấy đợt thu quỹ."));
    }

    private ClubDuesCycleResponse toCycleResponse(ClubDuesCycle cycle, long totalMembers, long paidCount, long totalCollected) {
        long unpaidCount = Math.max(0L, totalMembers - paidCount);
        return new ClubDuesCycleResponse(
                cycle.getId(),
                cycle.getClub().getId(),
                cycle.getTitle(),
                cycle.getAmount(),
                cycle.getDueDate(),
                cycle.getNote(),
                cycle.getStatus(),
                totalMembers,
                paidCount,
                unpaidCount,
                totalCollected,
                cycle.getCreatedAt()
        );
    }

    private ClubDuesPaymentResponse toPaymentResponse(ClubDuesPayment payment) {
        User user = payment.getUser();
        return new ClubDuesPaymentResponse(
                payment.getId(),
                payment.getCycle().getId(),
                payment.getMembership().getId(),
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getStudentCode(),
                payment.getAmount(),
                payment.getStatus(),
                payment.getPaidAt(),
                payment.getFinanceTransactionId(),
                payment.getRemindedAt()
        );
    }

    private Map<String, Object> cycleSnapshot(ClubDuesCycle cycle, int totalMembers) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("entity", "club_dues_cycle");
        map.put("title", cycle.getTitle());
        map.put("amount", cycle.getAmount());
        map.put("dueDate", cycle.getDueDate() != null ? cycle.getDueDate().toString() : null);
        map.put("status", cycle.getStatus());
        map.put("totalMembers", totalMembers);
        return map;
    }

    private Map<String, Object> paymentSnapshot(ClubDuesPayment payment) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("entity", "club_dues_payment");
        map.put("cycleId", payment.getCycle().getId());
        map.put("userId", payment.getUser().getId());
        map.put("amount", payment.getAmount());
        map.put("status", payment.getStatus());
        map.put("paidAt", payment.getPaidAt() != null ? payment.getPaidAt().toString() : null);
        map.put("financeTransactionId", payment.getFinanceTransactionId());
        return map;
    }

    private String safeName(User user) {
        if (user == null || user.getFullName() == null || user.getFullName().isBlank()) {
            return "Thành viên";
        }
        return user.getFullName().strip();
    }

    private String formatVnd(long amount) {
        return NumberFormat.getIntegerInstance(Locale.forLanguageTag("vi-VN")).format(amount) + " VNĐ";
    }

    private String blankToNull(String value) {
        if (value == null) return null;
        String stripped = value.strip();
        return stripped.isEmpty() ? null : stripped;
    }

    private String fit(String value, int maxLength) {
        if (value == null || value.length() <= maxLength) {
            return value;
        }
        return value.substring(0, maxLength);
    }
}
