package com.vju.club.service;

import com.vju.club.dto.request.CreateFinanceTransactionRequest;
import com.vju.club.dto.request.UpdateFinanceStatusRequest;
import com.vju.club.dto.response.ClubFinanceSummaryResponse;
import com.vju.club.dto.response.ClubFinanceTransactionResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.ClubFinanceTransaction;
import com.vju.club.entity.User;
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
import com.vju.club.service.impl.ClubFinanceServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ClubFinanceServiceImplTest {

    @Mock private ClubFinanceTransactionRepository transactionRepository;
    @Mock private ClubRepository clubRepository;
    @Mock private EventRepository eventRepository;
    @Mock private UserRepository userRepository;
    @Mock private PermissionAuthorizationService authorizationService;
    @Mock private AuditService auditService;

    private ClubFinanceServiceImpl service;
    private UUID clubId;
    private Club club;
    private Actor actor;
    private User user;

    @BeforeEach
    void setUp() {
        service = new ClubFinanceServiceImpl(
                transactionRepository, clubRepository, eventRepository, userRepository, authorizationService, auditService
        );
        clubId = UUID.randomUUID();
        club = new Club();
        club.setId(clubId);
        club.setCode("VJUC");
        club.setName("CLB Công nghệ VJU");
        club.setStatus(ClubStatus.ACTIVE);

        UUID userId = UUID.randomUUID();
        actor = new Actor(userId);
        user = new User();
        user.setId(userId);
        user.setFullName("Nguyễn Văn A");
    }

    @Test
    void listComputesBalanceFromApprovedOnlyAndFiltersItems() {
        when(authorizationService.hasPermission(actor, "finance.view", clubId, null)).thenReturn(true);
        when(clubRepository.findById(clubId)).thenReturn(Optional.of(club));

        ClubFinanceTransaction income = tx(FinanceTransactionType.INCOME, "MEMBERSHIP_FEE", "Quỹ thành viên HK1", 2_000_000L, FinanceTransactionStatus.APPROVED);
        ClubFinanceTransaction expense = tx(FinanceTransactionType.EXPENSE, "EVENT_EXPENSE", "Mua nước sự kiện", 450_000L, FinanceTransactionStatus.APPROVED);
        ClubFinanceTransaction pending = tx(FinanceTransactionType.EXPENSE, "EQUIPMENT", "Mua dây HDMI", 300_000L, FinanceTransactionStatus.PENDING);
        ClubFinanceTransaction rejected = tx(FinanceTransactionType.INCOME, "EVENT_SPONSOR", "Tài trợ huỷ", 5_000_000L, FinanceTransactionStatus.REJECTED);

        when(transactionRepository.findByClub_IdOrderByOccurredAtDescCreatedAtDesc(clubId))
                .thenReturn(List.of(income, expense, pending, rejected));

        ClubFinanceSummaryResponse allSummary = service.list(actor, clubId, null, null, null, null);
        assertEquals(2_000_000L, allSummary.totalIncomeVnd());
        assertEquals(450_000L, allSummary.totalExpenseVnd());
        assertEquals(1_550_000L, allSummary.balanceVnd());
        assertEquals(1L, allSummary.pendingCount());
        assertEquals(4, allSummary.items().size());

        ClubFinanceSummaryResponse filtered = service.list(actor, clubId, FinanceTransactionType.EXPENSE, null, null, "hdmi");
        assertEquals(1_550_000L, filtered.balanceVnd());
        assertEquals(1, filtered.items().size());
        assertEquals("Mua dây HDMI", filtered.items().getFirst().title());
    }

    @Test
    void createPersistsApprovedTransactionAndValidatesInputs() {
        when(clubRepository.findById(clubId)).thenReturn(Optional.of(club));
        when(userRepository.findById(actor.id())).thenReturn(Optional.of(user));
        when(transactionRepository.saveAndFlush(any(ClubFinanceTransaction.class))).thenAnswer(inv -> {
            ClubFinanceTransaction saved = inv.getArgument(0);
            saved.setId(UUID.randomUUID());
            return saved;
        });

        CreateFinanceTransactionRequest req = new CreateFinanceTransactionRequest(
                FinanceTransactionType.INCOME,
                "membership_fee",
                "  Đóng quỹ tháng 12  ",
                500_000L,
                null,
                OffsetDateTime.now(),
                null,
                "Thu đủ 10 bạn",
                "https://drive.google.com/receipt-1"
        );

        ClubFinanceTransactionResponse res = service.create(actor, clubId, req);
        assertEquals("INCOME", res.txType());
        assertEquals("MEMBERSHIP_FEE", res.category());
        assertEquals("Đóng quỹ tháng 12", res.title());
        assertEquals("APPROVED", res.status());
        assertEquals(actor.id(), res.approvedBy());
        verify(authorizationService).require(actor, "finance.manage", clubId, null);
        verify(auditService).record(eq(actor.id()), any(), eq(res.id()), eq(clubId), any(), any());

        CreateFinanceTransactionRequest badUrl = new CreateFinanceTransactionRequest(
                FinanceTransactionType.EXPENSE, "OTHER", "Chi khác", 50_000L,
                null, null, null, null, "javascript:alert(1)"
        );
        ApiException urlEx = assertThrows(ApiException.class, () -> service.create(actor, clubId, badUrl));
        assertEquals(HttpStatus.BAD_REQUEST, urlEx.getStatus());
        assertEquals("INVALID_RECEIPT_URL", urlEx.getCode());
    }

    @Test
    void updateStatusApprovesAndRejectsTransaction() {
        ClubFinanceTransaction pending = tx(FinanceTransactionType.EXPENSE, "EQUIPMENT", "Mua micro", 600_000L, FinanceTransactionStatus.PENDING);
        when(transactionRepository.findByIdAndClub_Id(pending.getId(), clubId)).thenReturn(Optional.of(pending));
        when(userRepository.findById(actor.id())).thenReturn(Optional.of(user));
        when(transactionRepository.saveAndFlush(any(ClubFinanceTransaction.class))).thenAnswer(inv -> inv.getArgument(0));

        ClubFinanceTransactionResponse approved = service.updateStatus(
                actor, clubId, pending.getId(), new UpdateFinanceStatusRequest(FinanceTransactionStatus.APPROVED, "Đã kiểm tra hoá đơn")
        );
        assertEquals("APPROVED", approved.status());
        assertNotNull(approved.approvedBy());
        assertEquals("Đã kiểm tra hoá đơn", approved.note());

        ClubFinanceTransactionResponse rejected = service.updateStatus(
                actor, clubId, pending.getId(), new UpdateFinanceStatusRequest(FinanceTransactionStatus.REJECTED, "Thiếu chứng từ")
        );
        assertEquals("REJECTED", rejected.status());
        assertNull(rejected.approvedBy());
    }

    @Test
    void deleteRejectsUnauthorizedActor() {
        UUID txId = UUID.randomUUID();
        doThrow(new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied"))
                .when(authorizationService).require(actor, "finance.manage", clubId, null);

        ApiException ex = assertThrows(ApiException.class, () -> service.delete(actor, clubId, txId));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }

    private ClubFinanceTransaction tx(
            FinanceTransactionType type,
            String category,
            String title,
            long amount,
            FinanceTransactionStatus status
    ) {
        ClubFinanceTransaction tx = new ClubFinanceTransaction();
        tx.setId(UUID.randomUUID());
        tx.setClub(club);
        tx.setTxType(type);
        tx.setCategory(category);
        tx.setTitle(title);
        tx.setAmountVnd(amount);
        tx.setOccurredAt(OffsetDateTime.now());
        tx.setStatus(status);
        tx.setRecordedBy(user);
        if (status == FinanceTransactionStatus.APPROVED) {
            tx.setApprovedBy(user);
        }
        return tx;
    }
}
