package com.vju.club.service.impl;

import com.vju.club.common.EventConstants;
import com.vju.club.dto.CoHostAndCampaignDtos.CampaignChildEventRow;
import com.vju.club.dto.CoHostAndCampaignDtos.CampaignClubContributionRow;
import com.vju.club.dto.CoHostAndCampaignDtos.CampaignRollupResponse;
import com.vju.club.entity.Event;
import com.vju.club.entity.EventCoHost;
import com.vju.club.enums.CoHostStatus;
import com.vju.club.enums.EventStatus;
import com.vju.club.error.ApiException;
import com.vju.club.repository.EventCoHostRepository;
import com.vju.club.repository.EventRepository;
import com.vju.club.repository.YouthUnionDirectiveRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.security.YouthUnionAuthorizationSupport;
import com.vju.club.service.CampaignRollupService;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CampaignRollupServiceImpl implements CampaignRollupService {

    private final EventRepository eventRepository;
    private final EventCoHostRepository coHostRepository;
    private final YouthUnionDirectiveRepository directiveRepository;
    private final PermissionAuthorizationService authorizationService;
    private final YouthUnionAuthorizationSupport youthUnionAuth;
    private final EntityManager entityManager;

    @Override
    @Transactional(readOnly = true)
    public CampaignRollupResponse getCampaignSummary(Actor actor, UUID parentEventId) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        Event parent = eventRepository.findWithRelationsById(parentEventId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "EVENT_NOT_FOUND", "Event not found"));
        boolean allowed = youthUnionAuth.hasYouthUnionPermission(actor, EventConstants.PERMISSION_VIEW)
                || authorizationService.hasPermission(actor, EventConstants.PERMISSION_VIEW, parent.getClub().getId(), null)
                || youthUnionAuth.hasAcceptedCoHostPermission(actor, parentEventId, EventConstants.PERMISSION_VIEW);
        if (!allowed) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied");
        }

        // Load child events (exclude CANCELLED)
        @SuppressWarnings("unchecked")
        List<Event> children = entityManager.createQuery("""
                        SELECT e FROM Event e
                        JOIN FETCH e.club c
                        WHERE e.parentEvent.id = :parentId
                          AND e.status <> :cancelled
                        ORDER BY e.startTime ASC
                        """, Event.class)
                .setParameter("parentId", parentEventId)
                .setParameter("cancelled", EventStatus.CANCELLED)
                .getResultList();

        List<UUID> allEventIds = new ArrayList<>();
        allEventIds.add(parentEventId);
        for (Event ch : children) {
            allEventIds.add(ch.getId());
        }

        long totalDirectives = directiveRepository.findByCampaignEvent_IdOrderByDueAtAsc(parentEventId).size();

        // Registrations & present counts per event
        Map<UUID, Long> regByEvent = queryCountByEvent("""
                SELECT r.event_id, COUNT(*)
                FROM event_registrations r
                WHERE r.event_id IN (:eventIds) AND r.status = 'REGISTERED'
                GROUP BY r.event_id
                """, allEventIds);

        Map<UUID, Long> presentByEvent = queryCountByEvent("""
                SELECT a.event_id, COUNT(*)
                FROM event_attendances a
                LEFT JOIN event_registrations r ON r.event_id = a.event_id AND r.user_id = a.user_id
                WHERE a.event_id IN (:eventIds)
                  AND a.status IN ('PRESENT', 'LATE')
                  AND (r.id IS NULL OR r.status = 'REGISTERED')
                GROUP BY a.event_id
                """, allEventIds);

        // Edge Case #15: Deduplicated unique participants across parent + all children
        Number uniqueNum = (Number) entityManager.createNativeQuery("""
                SELECT COUNT(DISTINCT a.user_id)
                FROM event_attendances a
                LEFT JOIN event_registrations r ON r.event_id = a.event_id AND r.user_id = a.user_id
                WHERE a.event_id IN (:eventIds)
                  AND a.status IN ('PRESENT', 'LATE')
                  AND (r.id IS NULL OR r.status = 'REGISTERED')
                """)
                .setParameter("eventIds", allEventIds)
                .getSingleResult();
        long uniqueParticipants = uniqueNum == null ? 0L : uniqueNum.longValue();

        Number certNum = (Number) entityManager.createNativeQuery("""
                SELECT COUNT(*)
                FROM event_certificates c
                WHERE c.event_id IN (:eventIds)
                  AND c.status = 'ISSUED'
                """)
                .setParameter("eventIds", allEventIds)
                .getSingleResult();
        long totalCerts = certNum == null ? 0L : certNum.longValue();

        // Edge Case #14: Fundraising roll-up ONLY sums DISTINCT APPROVED INCOME with is_campaign_contribution=TRUE
        @SuppressWarnings("unchecked")
        List<Object[]> financeRows = entityManager.createNativeQuery("""
                SELECT t.event_id, t.club_id, c.code, c.name, t.status, COALESCE(SUM(t.amount_vnd), 0)
                FROM club_finance_transactions t
                JOIN clubs c ON c.id = t.club_id
                WHERE t.event_id IN (:eventIds)
                  AND t.tx_type = 'INCOME'
                  AND t.is_campaign_contribution = TRUE
                  AND t.status IN ('APPROVED', 'PENDING')
                GROUP BY t.event_id, t.club_id, c.code, c.name, t.status
                """)
                .setParameter("eventIds", allEventIds)
                .getResultList();

        Map<UUID, Long> approvedByEvent = new HashMap<>();
        long totalApprovedVnd = 0L;
        long totalPendingVnd = 0L;
        Map<UUID, ClubContribAcc> clubAccs = new LinkedHashMap<>();

        for (Event ch : children) {
            ClubContribAcc acc = clubAccs.computeIfAbsent(ch.getClub().getId(),
                    id -> new ClubContribAcc(ch.getClub().getId(), ch.getClub().getCode(), ch.getClub().getName()));
            acc.eventCount++;
            acc.registrationCount += regByEvent.getOrDefault(ch.getId(), 0L);
            acc.presentCount += presentByEvent.getOrDefault(ch.getId(), 0L);
        }

        for (Object[] row : financeRows) {
            UUID evId = asUuid(row[0]);
            UUID cId = asUuid(row[1]);
            String cCode = row[2].toString();
            String cName = row[3].toString();
            String txStatus = row[4].toString();
            long amt = ((Number) row[5]).longValue();
            ClubContribAcc acc = clubAccs.computeIfAbsent(cId, id -> new ClubContribAcc(cId, cCode, cName));
            if ("APPROVED".equals(txStatus)) {
                totalApprovedVnd += amt;
                approvedByEvent.merge(evId, amt, Long::sum);
                acc.approvedFundraisingVnd += amt;
            } else if ("PENDING".equals(txStatus)) {
                totalPendingVnd += amt;
                acc.pendingFundraisingVnd += amt;
            }
        }

        // Accepted co-host codes per child event
        Map<UUID, List<String>> coHostsByEvent = children.isEmpty()
                ? Map.of()
                : coHostRepository.findByEventIdIn(children.stream().map(Event::getId).toList()).stream()
                .filter(ch -> ch.getStatus() == CoHostStatus.ACCEPTED && ch.getClub() != null)
                .collect(Collectors.groupingBy(EventCoHost::getEventId,
                        Collectors.mapping(ch -> ch.getClub().getCode(), Collectors.toList())));

        List<CampaignChildEventRow> childRows = children.stream()
                .map(ch -> new CampaignChildEventRow(
                        ch.getId(),
                        ch.getClub().getId(),
                        ch.getClub().getCode(),
                        ch.getClub().getName(),
                        ch.getTitle(),
                        ch.getStatus().name(),
                        ch.getSourceType().name(),
                        coHostsByEvent.getOrDefault(ch.getId(), List.of()),
                        regByEvent.getOrDefault(ch.getId(), 0L),
                        presentByEvent.getOrDefault(ch.getId(), 0L),
                        approvedByEvent.getOrDefault(ch.getId(), 0L)
                ))
                .toList();

        List<CampaignClubContributionRow> contribRows = clubAccs.values().stream()
                .map(a -> new CampaignClubContributionRow(
                        a.clubId, a.clubCode, a.clubName, a.eventCount,
                        a.registrationCount, a.presentCount, a.approvedFundraisingVnd, a.pendingFundraisingVnd))
                .sorted(Comparator.comparingLong(CampaignClubContributionRow::approvedFundraisingVnd).reversed()
                        .thenComparing(CampaignClubContributionRow::clubCode))
                .toList();

        long totalRegs = regByEvent.values().stream().mapToLong(Long::longValue).sum();
        long totalPresent = presentByEvent.values().stream().mapToLong(Long::longValue).sum();

        return new CampaignRollupResponse(
                parent.getId(),
                parent.getTitle(),
                parent.getClub().getCode(),
                parent.getAcademicTerm(),
                children.size(),
                totalDirectives,
                totalRegs,
                totalPresent,
                uniqueParticipants,
                totalCerts,
                totalApprovedVnd,
                totalPendingVnd,
                contribRows,
                childRows
        );
    }

    private Map<UUID, Long> queryCountByEvent(String sql, List<UUID> eventIds) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = entityManager.createNativeQuery(sql)
                .setParameter("eventIds", eventIds)
                .getResultList();
        Map<UUID, Long> map = new HashMap<>();
        for (Object[] r : rows) {
            map.put(asUuid(r[0]), ((Number) r[1]).longValue());
        }
        return map;
    }

    private static UUID asUuid(Object raw) {
        return raw instanceof UUID u ? u : UUID.fromString(raw.toString());
    }

    private static final class ClubContribAcc {
        final UUID clubId;
        final String clubCode;
        final String clubName;
        long eventCount;
        long registrationCount;
        long presentCount;
        long approvedFundraisingVnd;
        long pendingFundraisingVnd;

        ClubContribAcc(UUID clubId, String clubCode, String clubName) {
            this.clubId = clubId;
            this.clubCode = clubCode;
            this.clubName = clubName;
        }
    }
}
