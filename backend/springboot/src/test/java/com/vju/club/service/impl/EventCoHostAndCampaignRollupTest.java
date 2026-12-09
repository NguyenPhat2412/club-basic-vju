package com.vju.club.service.impl;

import com.vju.club.common.EventConstants;
import com.vju.club.dto.CoHostAndCampaignDtos.*;
import com.vju.club.entity.Club;
import com.vju.club.entity.Event;
import com.vju.club.entity.EventCoHost;
import com.vju.club.enums.*;
import com.vju.club.error.ApiException;
import com.vju.club.repository.*;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.security.YouthUnionAuthorizationSupport;
import com.vju.club.service.AuditService;
import com.vju.club.service.NotificationService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import jakarta.persistence.TypedQuery;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EventCoHostAndCampaignRollupTest {
    private static final Clock FIXED_CLOCK = Clock.fixed(Instant.parse("2026-12-09T10:00:00Z"), ZoneOffset.UTC);

    @Mock private EventRepository eventRepository;
    @Mock private ClubRepository clubRepository;
    @Mock private EventCoHostRepository coHostRepository;
    @Mock private MembershipRepository membershipRepository;
    @Mock private YouthUnionDirectiveRepository directiveRepository;
    @Mock private PermissionAuthorizationService authorizationService;
    @Mock private YouthUnionAuthorizationSupport youthUnionAuth;
    @Mock private NotificationService notificationService;
    @Mock private AuditService auditService;
    @Mock private EntityManager entityManager;

    private EventCoHostServiceImpl coHostService;
    private CampaignRollupServiceImpl campaignService;

    private Club bigHeart;
    private Club vac;
    private Club hasuko;
    private Club inactive;
    private Event fundraisingEvent;
    private Actor hostActor;
    private Actor vacActor;

    @BeforeEach
    void setUp() {
        coHostService = new EventCoHostServiceImpl(
                eventRepository, clubRepository, coHostRepository, membershipRepository,
                authorizationService, youthUnionAuth, notificationService, auditService, FIXED_CLOCK
        );
        campaignService = new CampaignRollupServiceImpl(
                eventRepository, coHostRepository, directiveRepository,
                authorizationService, youthUnionAuth, entityManager
        );

        bigHeart = club("BIGHEART", "CLB BigHeart", ClubStatus.ACTIVE);
        vac = club("VAC", "CLB VAC", ClubStatus.ACTIVE);
        hasuko = club("HASUKO", "CLB Hasuko", ClubStatus.ACTIVE);
        inactive = club("INACT", "CLB Ngừng", ClubStatus.INACTIVE);

        fundraisingEvent = new Event();
        fundraisingEvent.setId(UUID.randomUUID());
        fundraisingEvent.setClub(bigHeart);
        fundraisingEvent.setTitle("Gây quỹ Giáng sinh MHX/MĐÂ");
        fundraisingEvent.setStatus(EventStatus.OPEN_REGISTRATION);
        fundraisingEvent.setSourceType(EventSourceType.VJU_ANNUAL);

        hostActor = new Actor(UUID.randomUUID());
        vacActor = new Actor(UUID.randomUUID());
    }

    private Club club(String code, String name, ClubStatus status) {
        Club c = new Club();
        c.setId(UUID.randomUUID());
        c.setCode(code);
        c.setName(name);
        c.setStatus(status);
        return c;
    }

    // Edge Case #4 & #5 & #13: Non-host blocked (403 HOST_CLUB_ONLY), self-cohost (400), inactive club (409)
    @Test
    void inviteCoHostGuardsHostOnlySelfAndInactiveClub() {
        when(eventRepository.findWithRelationsById(fundraisingEvent.getId())).thenReturn(Optional.of(fundraisingEvent));

        // Non-host blocked
        ApiException nonHost = assertThrows(ApiException.class, () ->
                coHostService.inviteCoHosts(vacActor, bigHeart.getId(), fundraisingEvent.getId(),
                        new InviteCoHostsRequest(List.of(new CoHostInviteItem(vac.getId(), "Gói quà")))));
        assertEquals(HttpStatus.FORBIDDEN, nonHost.getStatus());
        assertEquals("HOST_CLUB_ONLY", nonHost.getCode());

        // Host permitted
        when(authorizationService.hasPermission(hostActor, EventConstants.PERMISSION_COHOST, bigHeart.getId(), null)).thenReturn(true);

        // Self-cohost blocked
        ApiException self = assertThrows(ApiException.class, () ->
                coHostService.inviteCoHosts(hostActor, bigHeart.getId(), fundraisingEvent.getId(),
                        new InviteCoHostsRequest(List.of(new CoHostInviteItem(bigHeart.getId(), "Tự mời")))));
        assertEquals(HttpStatus.BAD_REQUEST, self.getStatus());
        assertEquals("SELF_COHOST_NOT_ALLOWED", self.getCode());

        // Inactive club blocked
        when(clubRepository.findById(inactive.getId())).thenReturn(Optional.of(inactive));
        ApiException inact = assertThrows(ApiException.class, () ->
                coHostService.inviteCoHosts(hostActor, bigHeart.getId(), fundraisingEvent.getId(),
                        new InviteCoHostsRequest(List.of(new CoHostInviteItem(inactive.getId(), "Phối hợp")))));
        assertEquals(HttpStatus.CONFLICT, inact.getStatus());
        assertEquals("CLUB_INACTIVE", inact.getCode());
    }

    // Edge Case #6: Duplicate invite -> 409, Re-invite after DECLINED -> succeeds back to INVITED
    @Test
    void inviteCoHostBlocksDuplicateAndAllowsReinviteAfterDeclined() {
        when(eventRepository.findWithRelationsById(fundraisingEvent.getId())).thenReturn(Optional.of(fundraisingEvent));
        when(authorizationService.hasPermission(hostActor, EventConstants.PERMISSION_COHOST, bigHeart.getId(), null)).thenReturn(true);
        when(clubRepository.findById(vac.getId())).thenReturn(Optional.of(vac));

        EventCoHost existing = new EventCoHost();
        existing.setEventId(fundraisingEvent.getId());
        existing.setClubId(vac.getId());
        existing.setClub(vac);
        existing.setStatus(CoHostStatus.INVITED);

        when(coHostRepository.findByEventIdAndClubId(fundraisingEvent.getId(), vac.getId())).thenReturn(Optional.of(existing));

        ApiException dup = assertThrows(ApiException.class, () ->
                coHostService.inviteCoHosts(hostActor, bigHeart.getId(), fundraisingEvent.getId(),
                        new InviteCoHostsRequest(List.of(new CoHostInviteItem(vac.getId(), "Set quà")))));
        assertEquals(HttpStatus.CONFLICT, dup.getStatus());
        assertEquals("COHOST_ALREADY_EXISTS", dup.getCode());

        // Now mark as DECLINED -> re-invite should reset to INVITED
        existing.setStatus(CoHostStatus.DECLINED);
        when(coHostRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(coHostRepository.findByEventIdOrderByCreatedAtAsc(fundraisingEvent.getId())).thenReturn(List.of(existing));
        when(membershipRepository.findActiveUserIdsByClubId(vac.getId())).thenReturn(List.of());

        List<EventCoHostDetailResponse> res = coHostService.inviteCoHosts(hostActor, bigHeart.getId(), fundraisingEvent.getId(),
                new InviteCoHostsRequest(List.of(new CoHostInviteItem(vac.getId(), "Set quà Giáng sinh v2"))));
        assertEquals(CoHostStatus.INVITED, res.getFirst().status());
        assertEquals("Set quà Giáng sinh v2", res.getFirst().roleNote());
    }

    // Edge Case #8 & #12: Decline requires >=10 chars note; Accept works; Withdraw sets REMOVED & notifies host
    @Test
    void respondCoHostLifecycleAcceptDeclineAndWithdraw() {
        EventCoHost invite = new EventCoHost();
        invite.setEventId(fundraisingEvent.getId());
        invite.setClubId(vac.getId());
        invite.setClub(vac);
        invite.setStatus(CoHostStatus.INVITED);

        when(eventRepository.findWithRelationsById(fundraisingEvent.getId())).thenReturn(Optional.of(fundraisingEvent));
        when(coHostRepository.findByEventIdAndClubId(fundraisingEvent.getId(), vac.getId())).thenReturn(Optional.of(invite));
        when(authorizationService.hasPermission(vacActor, EventConstants.PERMISSION_COHOST, vac.getId(), null)).thenReturn(true);

        // Short decline reason rejected
        ApiException shortDecline = assertThrows(ApiException.class, () ->
                coHostService.respond(vacActor, fundraisingEvent.getId(), vac.getId(),
                        new RespondCoHostRequest(CoHostStatus.DECLINED, "Bận")));
        assertEquals(HttpStatus.BAD_REQUEST, shortDecline.getStatus());
        assertEquals("NOTE_REQUIRED", shortDecline.getCode());

        // Accept succeeds
        when(coHostRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));
        when(clubRepository.findById(vac.getId())).thenReturn(Optional.of(vac));
        when(membershipRepository.findActiveUserIdsByClubId(bigHeart.getId())).thenReturn(List.of(hostActor.id()));
        lenient().when(authorizationService.hasPermission(eq(vacActor), eq(EventConstants.PERMISSION_COHOST), eq(vac.getId()), isNull())).thenReturn(true);
        lenient().when(authorizationService.hasPermission(eq(new Actor(hostActor.id())), eq(EventConstants.PERMISSION_COHOST), eq(bigHeart.getId()), isNull())).thenReturn(true);

        EventCoHostDetailResponse accepted = coHostService.respond(vacActor, fundraisingEvent.getId(), vac.getId(),
                new RespondCoHostRequest(CoHostStatus.ACCEPTED, "VAC sẵn sàng làm set quà"));
        assertEquals(CoHostStatus.ACCEPTED, accepted.status());

        // Edge Case #12: Withdraw -> REMOVED & notifies host to reassign open tasks
        EventCoHostDetailResponse withdrawn = coHostService.respond(vacActor, fundraisingEvent.getId(), vac.getId(),
                new RespondCoHostRequest(CoHostStatus.REMOVED, "Trùng lịch thi cuối kỳ"));
        assertEquals(CoHostStatus.REMOVED, withdrawn.status());
        verify(auditService).record(eq(vacActor.id()), eq(AuditAction.EVENT_COHOST_REMOVED), eq(fundraisingEvent.getId()), eq(vac.getId()), any(), any());
    }

    // Edge Case #14 & #15: Campaign Roll-up separates APPROVED vs PENDING fundraising & deduplicates unique students
    @Test
    @SuppressWarnings("unchecked")
    void campaignRollupDeduplicatesParticipantsAndSeparatesApprovedVsPendingFundraising() {
        Event parentCampaign = new Event();
        parentCampaign.setId(UUID.randomUUID());
        parentCampaign.setClub(bigHeart);
        parentCampaign.setTitle("Chiến dịch Mùa Đông Ấm 2026");
        parentCampaign.setAcademicTerm("2026-2027-HK1");

        Event childHasuko = new Event();
        childHasuko.setId(UUID.randomUUID());
        childHasuko.setClub(hasuko);
        childHasuko.setTitle("Làm bánh gây quỹ MĐÂ");
        childHasuko.setStatus(EventStatus.COMPLETED);
        childHasuko.setSourceType(EventSourceType.VJU_ANNUAL);

        when(eventRepository.findWithRelationsById(parentCampaign.getId())).thenReturn(Optional.of(parentCampaign));
        when(youthUnionAuth.hasYouthUnionPermission(hostActor, EventConstants.PERMISSION_VIEW)).thenReturn(true);

        TypedQuery<Event> childQ = mock(TypedQuery.class);
        when(entityManager.createQuery(anyString(), eq(Event.class))).thenReturn(childQ);
        when(childQ.setParameter(anyString(), any())).thenReturn(childQ);
        when(childQ.getResultList()).thenReturn(List.of(fundraisingEvent, childHasuko));

        when(directiveRepository.findByCampaignEvent_IdOrderByDueAtAsc(parentCampaign.getId())).thenReturn(List.of());

        Query qReg = mock(Query.class);
        Query qPresent = mock(Query.class);
        Query qUnique = mock(Query.class);
        Query qCert = mock(Query.class);
        Query qFinance = mock(Query.class);
        when(entityManager.createNativeQuery(anyString()))
                .thenReturn(qReg, qPresent, qUnique, qCert, qFinance);
        for (Query q : List.of(qReg, qPresent, qUnique, qCert, qFinance)) {
            when(q.setParameter(anyString(), any())).thenReturn(q);
        }
        when(qReg.getResultList()).thenReturn(List.<Object[]>of(
                new Object[]{fundraisingEvent.getId(), 30L},
                new Object[]{childHasuko.getId(), 25L}));
        when(qPresent.getResultList()).thenReturn(List.<Object[]>of(
                new Object[]{fundraisingEvent.getId(), 28L},
                new Object[]{childHasuko.getId(), 22L}));
        when(qUnique.getSingleResult()).thenReturn(35L); // 50 total visits, 35 unique students!
        when(qCert.getSingleResult()).thenReturn(40L);
        when(qFinance.getResultList()).thenReturn(List.<Object[]>of(
                new Object[]{fundraisingEvent.getId(), bigHeart.getId(), "BIGHEART", "CLB BigHeart", "APPROVED", 4_500_000L},
                new Object[]{fundraisingEvent.getId(), vac.getId(), "VAC", "CLB VAC", "APPROVED", 2_000_000L},
                new Object[]{childHasuko.getId(), hasuko.getId(), "HASUKO", "CLB Hasuko", "PENDING", 1_200_000L}));

        EventCoHost acceptedVac = new EventCoHost();
        acceptedVac.setEventId(fundraisingEvent.getId());
        acceptedVac.setClubId(vac.getId());
        acceptedVac.setClub(vac);
        acceptedVac.setStatus(CoHostStatus.ACCEPTED);
        when(coHostRepository.findByEventIdIn(anyList())).thenReturn(List.of(acceptedVac));

        CampaignRollupResponse rollup = campaignService.getCampaignSummary(hostActor, parentCampaign.getId());
        assertEquals(2, rollup.childEventCount());
        assertEquals(50L, rollup.totalPresentVisits());
        assertEquals(35L, rollup.uniqueParticipants());
        assertEquals(6_500_000L, rollup.totalApprovedFundraisingVnd());
        assertEquals(1_200_000L, rollup.totalPendingFundraisingVnd());
        assertEquals(List.of("VAC"), rollup.childEvents().getFirst().acceptedCoHostCodes());
    }
}
