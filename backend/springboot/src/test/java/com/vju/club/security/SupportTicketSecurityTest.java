package com.vju.club.security;

import com.vju.club.annotation.RequirePermission;
import com.vju.club.common.SupportConstants;
import com.vju.club.dto.SupportTicketDtos.CreateSupportTicketRequest;
import com.vju.club.dto.SupportTicketDtos.UpdateSupportTicketRequest;
import com.vju.club.entity.SupportTicket;
import com.vju.club.entity.User;
import com.vju.club.enums.SupportTicketCategory;
import com.vju.club.enums.SupportTicketSeverity;
import com.vju.club.enums.SupportTicketStatus;
import com.vju.club.error.ApiException;
import com.vju.club.repository.SupportTicketRepository;
import com.vju.club.repository.UserRepository;
import com.vju.club.service.AuditService;
import com.vju.club.service.impl.SupportTicketServiceImpl;
import com.vju.club.service.impl.SystemSettingsServiceImpl;
import com.vju.club.storage.DocumentStorage;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.ByteArrayInputStream;
import java.lang.reflect.Method;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Defensive security tests for Support Channel URL sanitization, Support Ticket input
 * hardening, anti-spam limits, ownership isolation, and dedicated RBAC annotations.
 */
class SupportTicketSecurityTest {

    @ParameterizedTest
    @ValueSource(strings = {
            "javascript:alert(1)",
            "JAVASCRIPT:void(0)",
            "data:text/html,<script>alert(1)</script>",
            "vbscript:msgbox(1)",
            "file:///etc/passwd",
            "//evil.example.com/phish",
            "https://t.me/vju\r\nSet-Cookie: hacked=1",
            "https://t.me/vju with spaces",
            "https:///missing-host"
    })
    void rejectsMaliciousSupportChannelUrls(String maliciousUrl) {
        assertThatThrownBy(() -> SystemSettingsServiceImpl.sanitizeSupportUrl(maliciousUrl))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException apiEx = (ApiException) ex;
                    assertThat(apiEx.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(apiEx.getCode()).isEqualTo("INVALID_SUPPORT_URL");
                });
    }

    @Test
    void acceptsSafeHttpsAndMailtoSupportUrls() {
        assertThat(SystemSettingsServiceImpl.sanitizeSupportUrl("  https://m.me/vjuclubhub  "))
                .isEqualTo("https://m.me/vjuclubhub");
        assertThat(SystemSettingsServiceImpl.sanitizeSupportUrl("mailto:support@vju.ac.vn"))
                .isEqualTo("mailto:support@vju.ac.vn");
        assertThat(SystemSettingsServiceImpl.sanitizeSupportUrl("   ")).isNull();
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "https://evil.com/phish",
            "//evil.com/redirect",
            "javascript:alert(1)",
            "/home?q=<script>alert(1)</script>",
            "/home\"onclick=\"alert(1)",
            "/home with spaces"
    })
    void rejectsUnsafePagePathsInBugReports(String unsafePath) {
        assertThatThrownBy(() -> SupportTicketServiceImpl.sanitizePagePath(unsafePath))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException apiEx = (ApiException) ex;
                    assertThat(apiEx.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(apiEx.getCode()).isEqualTo("INVALID_PAGE_PATH");
                });
    }

    @Test
    void acceptsValidInternalPagePaths() {
        assertThat(SupportTicketServiceImpl.sanitizePagePath("/management?tab=settings"))
                .isEqualTo("/management?tab=settings");
        assertThat(SupportTicketServiceImpl.sanitizePagePath("/clubs/367b7bc4-b81b-4f70-a15e-58b2d2da3257"))
                .isEqualTo("/clubs/367b7bc4-b81b-4f70-a15e-58b2d2da3257");
        assertThat(SupportTicketServiceImpl.sanitizePagePath("  ")).isNull();
    }

    @Test
    void enforcesAntiSpamOpenTicketLimitPerUser() {
        SupportTicketRepository ticketRepo = mock(SupportTicketRepository.class);
        UserRepository userRepo = mock(UserRepository.class);
        AuditService audit = mock(AuditService.class);
        Clock fixed = Clock.fixed(Instant.parse("2026-11-30T00:00:00Z"), ZoneOffset.UTC);
        SupportTicketServiceImpl service = new SupportTicketServiceImpl(ticketRepo, userRepo, audit, fixed);

        UUID studentId = UUID.randomUUID();
        when(ticketRepo.countByReporter_IdAndStatusIn(eq(studentId), any()))
                .thenReturn((long) SupportConstants.MAX_OPEN_TICKETS_PER_USER);

        CreateSupportTicketRequest req = new CreateSupportTicketRequest(
                "Lỗi không bấm được nút gửi",
                "Mô tả chi tiết lỗi gặp phải khi thao tác trên trang chủ.",
                "BUG",
                "HIGH",
                "/home"
        );

        assertThatThrownBy(() -> service.createMyTicket(new Actor(studentId), req, "Mozilla/5.0"))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException apiEx = (ApiException) ex;
                    assertThat(apiEx.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(apiEx.getCode()).isEqualTo("SUPPORT_TICKET_LIMIT_REACHED");
                });
        verify(ticketRepo, never()).saveAndFlush(any());
    }

    @Test
    void stripsControlCharsOnCreateAndRecordsAdminResolution() {
        SupportTicketRepository ticketRepo = mock(SupportTicketRepository.class);
        UserRepository userRepo = mock(UserRepository.class);
        AuditService audit = mock(AuditService.class);
        Clock fixed = Clock.fixed(Instant.parse("2026-11-30T00:00:00Z"), ZoneOffset.UTC);
        SupportTicketServiceImpl service = new SupportTicketServiceImpl(ticketRepo, userRepo, audit, fixed);

        UUID studentId = UUID.randomUUID();
        UUID adminId = UUID.randomUUID();
        User student = new User();
        student.setId(studentId);
        student.setFullName("Sinh viên A");
        student.setEmail("sv@vju.local");
        User admin = new User();
        admin.setId(adminId);
        admin.setFullName("Quản trị viên");

        when(ticketRepo.countByReporter_IdAndStatusIn(eq(studentId), any())).thenReturn(0L);
        when(userRepo.findById(studentId)).thenReturn(Optional.of(student));
        when(userRepo.findById(adminId)).thenReturn(Optional.of(admin));
        when(ticketRepo.saveAndFlush(any(SupportTicket.class))).thenAnswer(inv -> inv.getArgument(0));

        CreateSupportTicketRequest createReq = new CreateSupportTicketRequest(
                "Lỗi hiển thị\u0000 ở trang sự kiện",
                "Chi tiết lỗi khi mở sự kiện\u0007 trên trình duyệt Safari.",
                "BUG",
                "HIGH",
                "/events"
        );
        var created = service.createMyTicket(new Actor(studentId), createReq, "Safari\r\nInjected: 1");
        assertThat(created.title()).isEqualTo("Lỗi hiển thị ở trang sự kiện");
        assertThat(created.description()).doesNotContain("\u0007");
        assertThat(created.ticketCode()).startsWith("SUP-202611-");
        assertThat(created.status()).isEqualTo("OPEN");

        SupportTicket existing = new SupportTicket();
        existing.setId(created.id());
        existing.setTicketCode(created.ticketCode());
        existing.setReporter(student);
        existing.setCategory(SupportTicketCategory.BUG);
        existing.setSeverity(SupportTicketSeverity.HIGH);
        existing.setStatus(SupportTicketStatus.OPEN);
        existing.setTitle(created.title());
        existing.setDescription(created.description());
        existing.setCreatedAt(OffsetDateTime.now(fixed));
        existing.setUpdatedAt(OffsetDateTime.now(fixed));
        when(ticketRepo.findById(existing.getId())).thenReturn(Optional.of(existing));

        var updated = service.updateTicket(new Actor(adminId), existing.getId(),
                new UpdateSupportTicketRequest("RESOLVED", null, "Đã khắc phục ở bản cập nhật mới."));
        assertThat(updated.status()).isEqualTo("RESOLVED");
        assertThat(updated.resolvedById()).isEqualTo(adminId);
        assertThat(updated.resolvedAt()).isNotNull();
        assertThat(updated.adminNote()).isEqualTo("Đã khắc phục ở bản cập nhật mới.");
    }

    @Test
    void adminMethodsEnforceDedicatedSupportRbacPermissions() throws Exception {
        Method listAll = SupportTicketServiceImpl.class.getMethod(
                "listAllTickets", Actor.class, String.class, String.class, String.class, String.class, int.class, int.class);
        Method update = SupportTicketServiceImpl.class.getMethod(
                "updateTicket", Actor.class, UUID.class, UpdateSupportTicketRequest.class);

        RequirePermission viewPerm = listAll.getAnnotation(RequirePermission.class);
        RequirePermission managePerm = update.getAnnotation(RequirePermission.class);
        assertThat(viewPerm).isNotNull();
        assertThat(viewPerm.value()).isEqualTo(SupportConstants.PERMISSION_TICKET_VIEW);
        assertThat(managePerm).isNotNull();
        assertThat(managePerm.value()).isEqualTo(SupportConstants.PERMISSION_TICKET_MANAGE);
    }

    @Test
    void screenshotUploadValidatesMagicBytesAndDownloadEnforcesOwnershipOrRbac() {
        SupportTicketRepository ticketRepo = mock(SupportTicketRepository.class);
        UserRepository userRepo = mock(UserRepository.class);
        AuditService audit = mock(AuditService.class);
        DocumentStorage storage = mock(DocumentStorage.class);
        PermissionAuthorizationService authz = mock(PermissionAuthorizationService.class);
        Clock fixed = Clock.fixed(Instant.parse("2026-12-21T00:00:00Z"), ZoneOffset.UTC);
        SupportTicketServiceImpl service = new SupportTicketServiceImpl(ticketRepo, userRepo, audit, fixed);
        ReflectionTestUtils.setField(service, "documentStorage", storage);
        ReflectionTestUtils.setField(service, "authorizationService", authz);

        UUID reporterId = UUID.randomUUID();
        UUID strangerId = UUID.randomUUID();
        UUID adminId = UUID.randomUUID();

        byte[] pngMagic = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00};
        var uploaded = service.uploadScreenshot(
                new Actor(reporterId),
                new MockMultipartFile("file", "capture.png", "image/png", pngMagic));
        assertThat(uploaded.screenshotStorageKey()).startsWith("support/" + reporterId + "/").endsWith(".png");
        assertThat(uploaded.contentType()).isEqualTo("image/png");
        verify(storage).put(eq(uploaded.screenshotStorageKey()), any(), eq((long) pngMagic.length), eq("image/png"));

        MockMultipartFile fakeSvg = new MockMultipartFile("file", "evil.png", "image/png", "<svg onload=alert(1)>".getBytes());
        assertThatThrownBy(() -> service.uploadScreenshot(new Actor(reporterId), fakeSvg))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.UNSUPPORTED_MEDIA_TYPE));

        assertThatThrownBy(() -> SupportTicketServiceImpl.sanitizeScreenshotStorageKey(strangerId, uploaded.screenshotStorageKey()))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getCode()).isEqualTo("INVALID_SCREENSHOT_KEY"));

        User reporter = new User();
        reporter.setId(reporterId);
        SupportTicket ticket = new SupportTicket();
        ticket.setId(UUID.randomUUID());
        ticket.setReporter(reporter);
        ticket.setScreenshotStorageKey(uploaded.screenshotStorageKey());
        ticket.setScreenshotFileName("capture.png");
        ticket.setScreenshotContentType("image/png");
        when(ticketRepo.findById(ticket.getId())).thenReturn(Optional.of(ticket));
        when(storage.open(uploaded.screenshotStorageKey()))
                .thenReturn(new DocumentStorage.StoredObject(new ByteArrayInputStream(pngMagic), pngMagic.length));
        when(authz.hasPermission(new Actor(strangerId), SupportConstants.PERMISSION_TICKET_VIEW, null, null)).thenReturn(false);
        when(authz.hasPermission(new Actor(adminId), SupportConstants.PERMISSION_TICKET_VIEW, null, null)).thenReturn(true);

        assertThat(service.openScreenshot(new Actor(reporterId), ticket.getId()).fileName()).isEqualTo("capture.png");
        assertThat(service.openScreenshot(new Actor(adminId), ticket.getId()).contentType()).isEqualTo("image/png");
        assertThatThrownBy(() -> service.openScreenshot(new Actor(strangerId), ticket.getId()))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }
}
