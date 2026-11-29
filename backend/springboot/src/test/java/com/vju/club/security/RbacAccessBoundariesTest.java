package com.vju.club.security;

import com.vju.club.common.ApiPaths;
import com.vju.club.common.ChatConstants;
import com.vju.club.config.SessionConfig;
import com.vju.club.entity.CertificateShareLink;
import com.vju.club.entity.Permission;
import com.vju.club.entity.Role;
import com.vju.club.entity.User;
import com.vju.club.enums.PermissionScope;
import com.vju.club.enums.UserStatus;
import com.vju.club.error.ApiException;
import com.vju.club.repository.CertificateShareLinkRepository;
import com.vju.club.repository.EventCertificateRepository;
import com.vju.club.repository.UserRepository;
import com.vju.club.repository.UserRoleRepository;
import com.vju.club.security.websocket.ActorPrincipal;
import com.vju.club.security.websocket.ChatStompChannelInterceptor;
import com.vju.club.service.impl.CertificateShareLinkServiceImpl;
import com.vju.club.service.impl.ChatAccessPolicy;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.session.web.http.DefaultCookieSerializer;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Defensive security & RBAC boundary test suite covering privilege-escalation prevention,
 * HttpOnly/SameSite/Secure session cookies, locked-account revocation, WebSocket STOMP
 * destination isolation, and certificate proof link ownership/PII masking.
 */
class RbacAccessBoundariesTest {

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void tcSec01_clubOfficerCannotEscalateAcrossClubsOrToGlobalOrSystemAdmin() {
        PermissionAuthorizationService auth = mock(PermissionAuthorizationService.class);
        UserRoleRepository userRoles = mock(UserRoleRepository.class);
        GrantGuard guard = new GrantGuard(auth, userRoles);

        Actor clubOfficer = new Actor(UUID.randomUUID());
        UUID clubA = UUID.randomUUID();
        UUID clubB = UUID.randomUUID();

        Permission clubUpdate = permission("club.update");
        when(auth.hasPermission(clubOfficer, "club.update", clubA, null)).thenReturn(true);
        when(auth.hasPermission(clubOfficer, "club.update", clubB, null)).thenReturn(false);
        when(auth.hasGlobalPermission(clubOfficer, "club.update")).thenReturn(false);
        when(userRoles.holdsRole(clubOfficer.id(), GrantGuard.SYSTEM_ADMIN)).thenReturn(false);

        // Allowed within own club
        guard.requireCanGrant(clubOfficer, List.of(clubUpdate), PermissionScope.CLUB, clubA, null);

        // Blocked across another club (horizontal escalation)
        assertThatThrownBy(() -> guard.requireCanGrant(clubOfficer, List.of(clubUpdate), PermissionScope.CLUB, clubB, null))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException apiEx = (ApiException) ex;
                    assertThat(apiEx.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(apiEx.getCode()).isEqualTo("GRANT_EXCEEDS_OWN_PERMISSIONS");
                });

        // Blocked escalating CLUB permission to GLOBAL scope (vertical escalation)
        assertThatThrownBy(() -> guard.requireCanGrant(clubOfficer, List.of(clubUpdate), PermissionScope.GLOBAL, null, null))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException apiEx = (ApiException) ex;
                    assertThat(apiEx.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(apiEx.getCode()).isEqualTo("GRANT_EXCEEDS_OWN_PERMISSIONS");
                });

        // Blocked assigning SYSTEM_ADMIN role
        Role sysAdminRole = new Role();
        sysAdminRole.setCode(GrantGuard.SYSTEM_ADMIN);
        sysAdminRole.setPermissions(Set.of(clubUpdate));
        assertThatThrownBy(() -> guard.requireCanGrantRole(clubOfficer, sysAdminRole, PermissionScope.GLOBAL, null, null))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException apiEx = (ApiException) ex;
                    assertThat(apiEx.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(apiEx.getCode()).isEqualTo("SYSTEM_ADMIN_ONLY");
                });
    }

    @Test
    void tcSec02_cannotRemoveOrDeactivateLastActiveSystemAdmin() {
        PermissionAuthorizationService auth = mock(PermissionAuthorizationService.class);
        UserRoleRepository userRoles = mock(UserRoleRepository.class);
        GrantGuard guard = new GrantGuard(auth, userRoles);

        UUID soleAdminId = UUID.randomUUID();
        when(userRoles.holdsRole(soleAdminId, GrantGuard.SYSTEM_ADMIN)).thenReturn(true);
        when(userRoles.countActiveHolders(GrantGuard.SYSTEM_ADMIN)).thenReturn(1L);

        assertThatThrownBy(() -> guard.requireNotLastSystemAdmin(soleAdminId))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException apiEx = (ApiException) ex;
                    assertThat(apiEx.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(apiEx.getCode()).isEqualTo("LAST_SYSTEM_ADMIN");
                });

        when(userRoles.countActiveHolders(GrantGuard.SYSTEM_ADMIN)).thenReturn(2L);
        guard.requireNotLastSystemAdmin(soleAdminId);
    }

    @Test
    void tcSec03_sessionCookieEnforcesHttpOnlySameSiteLaxAndProdSecureFlag() {
        SessionConfig config = new SessionConfig();
        DefaultCookieSerializer prodSerializer =
                ReflectionTestUtils.invokeMethod(config, "sessionCookieSerializer", true);
        assertThat(prodSerializer).isNotNull();
        assertThat(ReflectionTestUtils.getField(prodSerializer, "cookieName")).isEqualTo(SessionConfig.COOKIE_NAME);
        assertThat(ReflectionTestUtils.getField(prodSerializer, "cookiePath")).isEqualTo("/");
        assertThat(ReflectionTestUtils.getField(prodSerializer, "useHttpOnlyCookie")).isEqualTo(true);
        assertThat(ReflectionTestUtils.getField(prodSerializer, "sameSite")).isEqualTo("Lax");
        assertThat(ReflectionTestUtils.getField(prodSerializer, "useSecureCookie")).isEqualTo(true);
    }

    @Test
    void tcSec04_lockedAccountImmediatelyInvalidatesSessionAndBlocksRequests() throws Exception {
        UserRepository users = mock(UserRepository.class);
        AccountStatusFilter filter = new AccountStatusFilter(users);

        UUID userId = UUID.randomUUID();
        ClubPrincipal principal = new ClubPrincipal(userId, "locked@vju.local", null, true);
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(principal, null, List.of()));

        UserRepository.AccessState lockedState = new UserRepository.AccessState() {
            @Override public UserStatus getStatus() { return UserStatus.LOCKED; }
            @Override public boolean getRequiresPasswordChange() { return false; }
        };
        when(users.findAccessState(userId)).thenReturn(Optional.of(lockedState));

        MockHttpServletRequest request = new MockHttpServletRequest("GET", ApiPaths.API_V1 + "/users");
        MockHttpSession session = new MockHttpSession();
        request.setSession(session);
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        assertThat(response.getStatus()).isEqualTo(403);
        assertThat(response.getContentAsString()).contains("ACCOUNT_LOCKED");
        assertThat(session.isInvalid()).isTrue();
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        verify(chain, never()).doFilter(any(), any());
    }

    @Test
    void tcSec05_stompInterceptorRejectsUnauthorizedChannelSubscriptionsAndArbitraryTopics() {
        ChatAccessPolicy chatAccessPolicy = mock(ChatAccessPolicy.class);
        UserRepository users = mock(UserRepository.class);
        ChatStompChannelInterceptor interceptor = new ChatStompChannelInterceptor(chatAccessPolicy, users);
        MessageChannel outbound = mock(MessageChannel.class);

        UUID studentId = UUID.randomUUID();
        UUID restrictedChannelId = UUID.randomUUID();
        User activeStudent = new User();
        activeStudent.setId(studentId);
        activeStudent.setStatus(UserStatus.ACTIVE);
        activeStudent.setRequiresPasswordChange(false);
        when(users.findById(studentId)).thenReturn(Optional.of(activeStudent));
        doThrow(new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Forbidden"))
                .when(chatAccessPolicy)
                .requireChannelAccessById(eq(new Actor(studentId)), eq(restrictedChannelId), eq(ChatConstants.PERMISSION_VIEW), eq(false));

        // 1. Unauthenticated CONNECT is rejected
        StompHeaderAccessor anonConnect = StompHeaderAccessor.create(StompCommand.CONNECT);
        Message<byte[]> anonMsg = MessageBuilder.createMessage(new byte[0], anonConnect.getMessageHeaders());
        assertThatThrownBy(() -> interceptor.preSend(anonMsg, outbound))
                .isInstanceOf(MessagingException.class)
                .hasMessageContaining("UNAUTHORIZED");

        // 2. Arbitrary /topic/... subscription is rejected
        StompHeaderAccessor rogueSub = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        rogueSub.setUser(new ActorPrincipal(studentId, "Student"));
        rogueSub.setDestination("/topic/admin.secrets");
        Message<byte[]> rogueMsg = MessageBuilder.createMessage(new byte[0], rogueSub.getMessageHeaders());
        assertThatThrownBy(() -> interceptor.preSend(rogueMsg, outbound))
                .isInstanceOf(MessagingException.class)
                .hasMessageContaining("PERMISSION_DENIED");

        // 3. Channel without chat.view permission is rejected
        StompHeaderAccessor foreignChannelSub = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        foreignChannelSub.setUser(new ActorPrincipal(studentId, "Student"));
        foreignChannelSub.setDestination("/topic/channels." + restrictedChannelId);
        Message<byte[]> foreignMsg = MessageBuilder.createMessage(new byte[0], foreignChannelSub.getMessageHeaders());
        assertThatThrownBy(() -> interceptor.preSend(foreignMsg, outbound))
                .isInstanceOf(MessagingException.class)
                .hasMessageContaining("PERMISSION_DENIED");

        // 4. Arbitrary SEND destination is rejected
        StompHeaderAccessor rogueSend = StompHeaderAccessor.create(StompCommand.SEND);
        rogueSend.setUser(new ActorPrincipal(studentId, "Student"));
        rogueSend.setDestination("/app/system.broadcast");
        Message<byte[]> rogueSendMsg = MessageBuilder.createMessage(new byte[0], rogueSend.getMessageHeaders());
        assertThatThrownBy(() -> interceptor.preSend(rogueSendMsg, outbound))
                .isInstanceOf(MessagingException.class)
                .hasMessageContaining("PERMISSION_DENIED");
    }

    @Test
    void tcSec06_certificateShareLinkEnforcesOwnershipAndMasksRevokedProofPii() {
        CertificateShareLinkRepository linkRepo = mock(CertificateShareLinkRepository.class);
        EventCertificateRepository certRepo = mock(EventCertificateRepository.class);
        UserRepository userRepo = mock(UserRepository.class);
        Clock fixedClock = Clock.fixed(Instant.parse("2026-11-30T00:00:00Z"), ZoneOffset.UTC);
        CertificateShareLinkServiceImpl service = new CertificateShareLinkServiceImpl(linkRepo, certRepo, userRepo, fixedClock);

        UUID ownerId = UUID.randomUUID();
        UUID attackerId = UUID.randomUUID();
        UUID linkId = UUID.randomUUID();

        // Attacker cannot revoke someone else's link
        when(linkRepo.findByIdAndUser_Id(linkId, attackerId)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.revoke(new Actor(attackerId), linkId))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getCode()).isEqualTo("SHARE_LINK_NOT_FOUND"));

        // Revoked link hides owner fullName, studentCode, and certificate items
        User owner = new User();
        owner.setId(ownerId);
        owner.setFullName("Nguyễn Văn Bảo Mật");
        owner.setStudentCode("23110999");

        CertificateShareLink revokedLink = new CertificateShareLink();
        revokedLink.setId(linkId);
        revokedLink.setToken("revoked-proof-token");
        revokedLink.setUser(owner);
        revokedLink.setCreatedAt(OffsetDateTime.now(fixedClock).minusDays(2));
        revokedLink.setRevokedAt(OffsetDateTime.now(fixedClock).minusHours(1));
        revokedLink.setViewCount(3);

        when(linkRepo.findWithUserByToken("revoked-proof-token")).thenReturn(Optional.of(revokedLink));

        var proof = service.resolvePublicProof("revoked-proof-token");
        assertThat(proof.active()).isFalse();
        assertThat(proof.revoked()).isTrue();
        assertThat(proof.studentName()).isNull();
        assertThat(proof.studentCode()).isNull();
        assertThat(proof.items()).isEmpty();
        verify(certRepo, never()).findByUser_IdOrderByIssuedAtDesc(any());
    }

    private static Permission permission(String key) {
        Permission p = new Permission();
        p.setId(UUID.randomUUID());
        p.setPermissionKey(key);
        p.setScope(PermissionScope.CLUB);
        p.setActive(true);
        return p;
    }
}
