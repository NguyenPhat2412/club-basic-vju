package com.vju.club.service.impl;

import com.vju.club.common.AcademicTermUtil;
import com.vju.club.common.EventConstants;
import com.vju.club.config.CacheConfig;
import com.vju.club.dto.AnnualPlanDtos.AnnualPlanResponse;
import com.vju.club.dto.AnnualPlanDtos.AnnualPlanUnitSummary;
import com.vju.club.dto.AnnualPlanDtos.ImportAnnualPlanItem;
import com.vju.club.dto.AnnualPlanDtos.ImportAnnualPlanRequest;
import com.vju.club.dto.AnnualPlanDtos.ImportAnnualPlanResponse;
import com.vju.club.dto.AnnualPlanDtos.ImportAnnualPlanRowResult;
import com.vju.club.dto.response.EventResponse;
import com.vju.club.entity.Club;
import com.vju.club.entity.Event;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.CampusZone;
import com.vju.club.enums.ClubStatus;
import com.vju.club.enums.EventActivityTier;
import com.vju.club.enums.EventPlanCategory;
import com.vju.club.enums.EventScale;
import com.vju.club.enums.EventSourceType;
import com.vju.club.enums.EventStatus;
import com.vju.club.enums.EventType;
import com.vju.club.error.ApiException;
import com.vju.club.mapper.EventMapper;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.EventRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.security.YouthUnionAuthorizationSupport;
import com.vju.club.service.AuditService;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AnnualPlanServiceImpl {
    private static final Map<String, String> CLUB_CODE_ALIASES = Map.ofEntries(
            Map.entry("ĐTN", "DOANVJU"),
            Map.entry("DTN", "DOANVJU"),
            Map.entry("DOAN", "DOANVJU"),
            Map.entry("DOANVJU", "DOANVJU"),
            Map.entry("CLB ARC", "ARC"),
            Map.entry("CLB BIGHEART", "BIGHEART"),
            Map.entry("CLB HASUKO", "HASUKO"),
            Map.entry("CLB MONOZUKURI", "MONOZUKURI"),
            Map.entry("CLB NEB", "NEB"),
            Map.entry("CLB OUVEVJU", "OUVEVJU"),
            Map.entry("CLB SUNPINKEY", "SUNPINKEY"),
            Map.entry("CLB VAC", "VAC"),
            Map.entry("CLB VJUA", "VJUA"),
            Map.entry("CLB VJUB", "VJUB"),
            Map.entry("CLB VJUP", "VJUP"),
            Map.entry("CLB VJUS", "VJUS")
    );

    private final EventRepository eventRepository;
    private final EventApprovalServiceImpl approvalService;
    private final ClubRepository clubRepository;
    private final PermissionAuthorizationService authorizationService;
    private final YouthUnionAuthorizationSupport youthUnionAuth;
    private final EventMapper eventMapper;
    private final AuditService auditService;
    private final Clock clock;

    @Transactional(readOnly = true)
    public AnnualPlanResponse listAnnualPlan(
            Actor actor,
            String academicYear,
            EventPlanCategory planCategory,
            UUID clubId,
            EventActivityTier activityTier,
            EventScale eventScale,
            CampusZone campusZone,
            EventStatus status,
            String search,
            int offset,
            int limit
    ) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        String normalizedYear = AcademicTermUtil.normalizeAndValidateAcademicYear(academicYear);
        boolean crossUnit = isCrossUnitViewer(actor);
        Set<UUID> permittedClubIds = collectPermittedClubIds(actor);

        if (!crossUnit && permittedClubIds.isEmpty()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied");
        }
        if (clubId != null && !crossUnit && !permittedClubIds.contains(clubId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied");
        }

        List<Event> allScoped = eventRepository.findAllForAnnualPlan(
                normalizedYear,
                clubId,
                crossUnit ? null : permittedClubIds
        );

        Map<UUID, UnitAcc> unitMap = new LinkedHashMap<>();
        List<Club> activeClubs = clubRepository.findAll().stream()
                .filter(c -> c.getStatus() == ClubStatus.ACTIVE)
                .filter(c -> clubId == null || c.getId().equals(clubId))
                .filter(c -> crossUnit || permittedClubIds.contains(c.getId()))
                .sorted(Comparator
                        .comparingInt((Club c) -> youthUnionAuth.isYouthUnionClub(c) ? 0 : 1)
                        .thenComparing(Club::getCode, String.CASE_INSENSITIVE_ORDER))
                .toList();
        for (Club c : activeClubs) {
            unitMap.put(c.getId(), new UnitAcc(c.getId(), c.getCode(), c.getName()));
        }

        long generalCount = 0;
        long recurringInternalCount = 0;
        long totalBudget = 0;
        Map<String, Long> byStatus = new LinkedHashMap<>();
        Map<String, Long> byScale = new LinkedHashMap<>();

        for (Event e : allScoped) {
            if (e.getStatus() == EventStatus.CANCELLED) {
                continue;
            }
            if (e.getPlanCategory() == EventPlanCategory.RECURRING_INTERNAL) {
                recurringInternalCount++;
            } else {
                generalCount++;
            }
            long budget = e.getRequestedBudgetVnd() != null ? e.getRequestedBudgetVnd() : 0L;
            totalBudget += budget;
            String stKey = e.getStatus().name();
            byStatus.merge(stKey, 1L, Long::sum);
            String scKey = e.getEventScale() != null ? e.getEventScale().name() : EventScale.CAMPUS.name();
            byScale.merge(scKey, 1L, Long::sum);

            UnitAcc acc = unitMap.computeIfAbsent(e.getClub().getId(),
                    id -> new UnitAcc(id, e.getClub().getCode(), e.getClub().getName()));
            acc.totalActivities++;
            if (e.getPlanCategory() == EventPlanCategory.RECURRING_INTERNAL) {
                acc.recurringInternalCount++;
            } else {
                acc.generalCount++;
            }
            if (e.getStatus() == EventStatus.COMPLETED) {
                acc.completedCount++;
            } else if (e.getStatus() == EventStatus.PLAN_APPROVED
                    || e.getStatus() == EventStatus.OPEN_REGISTRATION
                    || e.getStatus() == EventStatus.CLOSED_REGISTRATION) {
                acc.approvedOrActiveCount++;
            }
            acc.totalRequestedBudgetVnd += budget;
        }

        String q = search == null ? "" : search.strip().toLowerCase(Locale.ROOT);
        List<Event> filtered = allScoped.stream()
                .filter(e -> planCategory == null || e.getPlanCategory() == planCategory)
                .filter(e -> activityTier == null || e.getActivityTier() == activityTier)
                .filter(e -> eventScale == null || e.getEventScale() == eventScale)
                .filter(e -> campusZone == null || e.getCampusZone() == campusZone)
                .filter(e -> status == null || e.getStatus() == status)
                .filter(e -> q.isEmpty() || matchesSearch(e, q))
                .sorted(Comparator
                        .comparingInt((Event e) -> youthUnionAuth.isYouthUnionClub(e.getClub()) ? 0 : 1)
                        .thenComparing(e -> e.getClub().getCode(), String.CASE_INSENSITIVE_ORDER)
                        .thenComparing(Event::getStartTime, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(Event::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();

        int fromIdx = Math.min(offset, filtered.size());
        int toIdx = Math.min(fromIdx + limit, filtered.size());
        List<EventResponse> pageItems = filtered.subList(fromIdx, toIdx).stream()
                .map(eventMapper::toResponse)
                .toList();

        List<AnnualPlanUnitSummary> unitSummaries = unitMap.values().stream()
                .map(u -> new AnnualPlanUnitSummary(
                        u.clubId, u.clubCode, u.clubName, u.totalActivities,
                        u.generalCount, u.recurringInternalCount, u.completedCount,
                        u.approvedOrActiveCount, u.totalRequestedBudgetVnd))
                .toList();

        return new AnnualPlanResponse(
                normalizedYear,
                generalCount + recurringInternalCount,
                generalCount,
                recurringInternalCount,
                totalBudget,
                byStatus,
                byScale,
                unitSummaries,
                pageItems,
                filtered.size(),
                offset,
                limit
        );
    }

    @Transactional
    @CacheEvict(cacheNames = CacheConfig.CACHE_PUBLIC_EVENTS, allEntries = true)
    public ImportAnnualPlanResponse importAnnualPlan(Actor actor, ImportAnnualPlanRequest request) {
        if (actor == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required");
        }
        String normalizedYear = AcademicTermUtil.normalizeAndValidateAcademicYear(request.academicYear());
        boolean approver = youthUnionAuth.hasYouthUnionPermission(actor, EventConstants.PERMISSION_APPROVE);
        boolean crossUnitImporter = approver
                || youthUnionAuth.hasYouthUnionPermission(actor, EventConstants.PERMISSION_CREATE);
        Set<UUID> permittedCreateClubs = crossUnitImporter
                ? Set.of()
                : youthUnionAuth.getPermittedClubsIncludingDepartment(actor, EventConstants.PERMISSION_CREATE);

        Map<String, Club> clubsByUpperCode = new HashMap<>();
        for (Club club : clubRepository.findAll()) {
            if (club.getStatus() == ClubStatus.ACTIVE && club.getCode() != null) {
                clubsByUpperCode.put(club.getCode().trim().toUpperCase(Locale.ROOT), club);
            }
        }

        // Existing dedup keys within the target academic year
        Map<UUID, Set<String>> existingKeysByClub = new HashMap<>();
        for (Event e : eventRepository.findAllForAnnualPlan(normalizedYear, null, null)) {
            existingKeysByClub
                    .computeIfAbsent(e.getClub().getId(), k -> new LinkedHashSet<>())
                    .add(dedupKey(e.getPlanCategory(), e.getTitle(), e.getTentativeTimeLabel(), e.getStartTime()));
        }

        OffsetDateTime now = OffsetDateTime.now(clock);
        Map<UUID, Boolean> opensDirectly = new HashMap<>();
        int createdCount = 0;
        int skippedCount = 0;
        int failedCount = 0;
        long totalBudget = 0L;
        List<ImportAnnualPlanRowResult> results = new ArrayList<>();

        for (int i = 0; i < request.items().size(); i++) {
            int rowNum = i + 1;
            ImportAnnualPlanItem item = request.items().get(i);
            Club club = resolveClub(item.clubCode(), clubsByUpperCode);
            if (club == null) {
                failedCount++;
                results.add(new ImportAnnualPlanRowResult(rowNum, item.clubCode(), item.title(), "FAILED",
                        "Không tìm thấy đơn vị/CLB khớp mã \"" + item.clubCode() + "\"", null));
                continue;
            }
            if (!crossUnitImporter && !permittedCreateClubs.contains(club.getId())) {
                failedCount++;
                results.add(new ImportAnnualPlanRowResult(rowNum, club.getCode(), item.title(), "FAILED",
                        "Bạn không có quyền nhập kế hoạch năm cho " + club.getCode(), null));
                continue;
            }

            EventPlanCategory category = item.planCategory() != null ? item.planCategory() : EventPlanCategory.GENERAL;
            String title = item.title().strip();
            String tentative = EventPlanningSupport.cleanText(item.tentativeTimeLabel());
            if (item.startTime() == null && tentative == null) {
                tentative = "Chưa chốt thời gian (" + normalizedYear + ")";
            }

            EventStatus targetStatus = resolveImportedStatus(item,
                    opensDirectly.computeIfAbsent(club.getId(), id -> approvalService.canOpenDirectly(actor, club)));
            OffsetDateTime start = item.startTime();
            OffsetDateTime end = item.endTime();
            OffsetDateTime deadline = item.registrationDeadline();
            if (start != null && end == null) {
                end = start.plusHours(3);
            }
            if (start != null && deadline == null) {
                deadline = start;
            }
            // If completed/open imported without concrete date, gracefully downgrade to PLAN_APPROVED/DRAFT
            // unless timestamps are present, keeping DB constraint 100% intact.
            if (start == null && (targetStatus == EventStatus.OPEN_REGISTRATION
                    || targetStatus == EventStatus.CLOSED_REGISTRATION
                    || targetStatus == EventStatus.COMPLETED)) {
                targetStatus = EventStatus.PLAN_APPROVED;
            }

            try {
                EventPlanningSupport.validateTimestampsForStatus(start, end, deadline, tentative, targetStatus, false, now);
                String planUrl = EventPlanningSupport.normalizeSafeLink(item.planDocumentUrl(), "planDocumentUrl");
                String budgetUrl = EventPlanningSupport.normalizeSafeLink(item.budgetDocumentUrl(), "budgetDocumentUrl");
                String reportUrl = EventPlanningSupport.normalizeSafeLink(item.postReportUrl(), "postReportUrl");

                String key = dedupKey(category, title, tentative, start);
                Set<String> clubKeys = existingKeysByClub.computeIfAbsent(club.getId(), k -> new LinkedHashSet<>());
                if (!clubKeys.add(key)) {
                    skippedCount++;
                    results.add(new ImportAnnualPlanRowResult(rowNum, club.getCode(), title, "SKIPPED_DUPLICATE",
                            "Hoạt động đã tồn tại trong kế hoạch năm " + normalizedYear, null));
                    continue;
                }

                long budget = item.requestedBudgetVnd() != null ? item.requestedBudgetVnd() : 0L;
                totalBudget += budget;

                if (request.dryRun()) {
                    createdCount++;
                    results.add(new ImportAnnualPlanRowResult(rowNum, club.getCode(), title, "WOULD_CREATE",
                            "Hợp lệ (" + targetStatus.name() + ")", null));
                    continue;
                }

                Event event = new Event();
                event.setClub(club);
                event.setTitle(title);
                event.setDescription(EventPlanningSupport.cleanText(item.description()));
                event.setEventType(category == EventPlanCategory.RECURRING_INTERNAL ? EventType.MEETING : EventType.CLUB_EVENT);
                event.setLocation(EventPlanningSupport.cleanText(item.location()));
                event.setStartTime(start);
                event.setEndTime(end);
                event.setRegistrationDeadline(deadline);
                event.setAcademicTerm(AcademicTermUtil.deriveFromStartTime(start));
                event.setAcademicYear(normalizedYear);
                event.setPlanCategory(category);
                event.setActivityTier(item.activityTier());
                EventScale scale = item.eventScale() != null
                        ? item.eventScale()
                        : (category == EventPlanCategory.RECURRING_INTERNAL ? EventScale.INTERNAL : EventScale.CAMPUS);
                event.setEventScale(scale);
                event.setAllowPublicAttendees(scale != EventScale.INTERNAL);
                event.setAllowCtv(scale != EventScale.INTERNAL && item.activityTier() == EventActivityTier.MAJOR);
                event.setCampusZone(item.campusZone());
                event.setTentativeTimeLabel(tentative);
                event.setDurationLabel(EventPlanningSupport.cleanText(item.durationLabel()));
                event.setRequestedBudgetVnd(item.requestedBudgetVnd());
                event.setExternalCoHosts(EventPlanningSupport.cleanText(item.externalCoHosts()));
                event.setPlanDocumentUrl(planUrl);
                event.setBudgetDocumentUrl(budgetUrl);
                event.setPostReportUrl(reportUrl);
                event.setPlanNotes(EventPlanningSupport.cleanText(item.planNotes()));
                event.setStatus(targetStatus);
                event.setSourceType(youthUnionAuth.isYouthUnionClub(club)
                        ? EventSourceType.VJU_ANNUAL
                        : (scale == EventScale.VNU ? EventSourceType.VNU_DIRECTIVE : EventSourceType.CLUB_INITIATIVE));
                if (targetStatus == EventStatus.PENDING_APPROVAL) {
                    event.setSubmittedForApprovalAt(now);
                    event.setSubmittedForApprovalBy(actor.id());
                } else if (targetStatus == EventStatus.PLAN_APPROVED || targetStatus == EventStatus.OPEN_REGISTRATION) {
                    event.setApprovedAt(now);
                    event.setApprovedBy(actor.id());
                } else if (targetStatus == EventStatus.COMPLETED) {
                    event.setCompletedAt(end != null ? end : now);
                }

                if (item.coHostClubCodes() != null) {
                    for (String code : item.coHostClubCodes()) {
                        Club coHost = resolveClub(code, clubsByUpperCode);
                        if (coHost != null && !coHost.getId().equals(club.getId())) {
                            event.getCoHosts().add(coHost);
                        }
                    }
                }

                Event saved = eventRepository.save(event);
                createdCount++;
                results.add(new ImportAnnualPlanRowResult(rowNum, club.getCode(), title, "CREATED",
                        "Đã tạo (" + targetStatus.name() + ")", saved.getId()));
            } catch (ApiException ex) {
                failedCount++;
                results.add(new ImportAnnualPlanRowResult(rowNum, club.getCode(), title, "FAILED", ex.getMessage(), null));
            }
        }

        if (!request.dryRun() && createdCount > 0) {
            auditService.record(actor.id(), AuditAction.EVENT_CREATED, UUID.randomUUID(), null, null,
                    Map.of("action", "ANNUAL_PLAN_IMPORT", "academicYear", normalizedYear,
                            "createdCount", createdCount, "skippedDuplicateCount", skippedCount));
        }

        return new ImportAnnualPlanResponse(
                normalizedYear,
                request.dryRun(),
                request.items().size(),
                createdCount,
                skippedCount,
                failedCount,
                totalBudget,
                results
        );
    }

    /** Other clubs' drafts and budgets are for Youth Union officers; event.view and club.view belong to every member. */
    private boolean isCrossUnitViewer(Actor actor) {
        return youthUnionAuth.hasYouthUnionPermission(actor, EventConstants.PERMISSION_UPDATE)
                || youthUnionAuth.hasYouthUnionPermission(actor, EventConstants.PERMISSION_CREATE)
                || youthUnionAuth.hasYouthUnionPermission(actor, EventConstants.PERMISSION_APPROVE);
    }

    private Set<UUID> collectPermittedClubIds(Actor actor) {
        Set<UUID> ids = new LinkedHashSet<>();
        ids.addAll(youthUnionAuth.getPermittedClubsIncludingDepartment(actor, EventConstants.PERMISSION_VIEW));
        ids.addAll(youthUnionAuth.getPermittedClubsIncludingDepartment(actor, EventConstants.PERMISSION_CREATE));
        ids.addAll(youthUnionAuth.getPermittedClubsIncludingDepartment(actor, EventConstants.PERMISSION_UPDATE));
        return ids;
    }

    private static Club resolveClub(String rawCode, Map<String, Club> clubsByUpperCode) {
        if (rawCode == null || rawCode.isBlank()) {
            return null;
        }
        String key = rawCode.strip().toUpperCase(Locale.ROOT);
        String canonical = CLUB_CODE_ALIASES.getOrDefault(key, key.replaceFirst("^CLB\\s+", ""));
        return clubsByUpperCode.get(canonical);
    }

    private static EventStatus resolveImportedStatus(ImportAnnualPlanItem item, boolean approver) {
        EventStatus requested = item.status();
        if (requested == null) {
            return EventStatus.DRAFT;
        }
        if (!approver && (requested == EventStatus.PLAN_APPROVED
                || requested == EventStatus.OPEN_REGISTRATION
                || requested == EventStatus.CLOSED_REGISTRATION)) {
            return EventStatus.PENDING_APPROVAL;
        }
        if (!approver && requested == EventStatus.COMPLETED && item.startTime() == null) {
            return EventStatus.DRAFT;
        }
        return requested;
    }

    private static String dedupKey(EventPlanCategory cat, String title, String tentative, OffsetDateTime start) {
        String normTitle = title == null ? "" : title.strip().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
        String timeKey = start != null
                ? start.toLocalDate().toString()
                : (tentative == null ? "" : tentative.strip().toLowerCase(Locale.ROOT).replaceAll("\\s+", " "));
        return (cat == null ? "GENERAL" : cat.name()) + "|" + normTitle + "|" + timeKey;
    }

    private static boolean matchesSearch(Event e, String q) {
        return contains(e.getTitle(), q)
                || contains(e.getDescription(), q)
                || contains(e.getTentativeTimeLabel(), q)
                || contains(e.getExternalCoHosts(), q)
                || contains(e.getLocation(), q)
                || contains(e.getClub().getCode(), q)
                || contains(e.getClub().getName(), q);
    }

    private static boolean contains(String val, String q) {
        return val != null && val.toLowerCase(Locale.ROOT).contains(q);
    }

    private static final class UnitAcc {
        final UUID clubId;
        final String clubCode;
        final String clubName;
        long totalActivities;
        long generalCount;
        long recurringInternalCount;
        long completedCount;
        long approvedOrActiveCount;
        long totalRequestedBudgetVnd;

        UnitAcc(UUID clubId, String clubCode, String clubName) {
            this.clubId = clubId;
            this.clubCode = clubCode;
            this.clubName = clubName;
        }
    }
}
