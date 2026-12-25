package com.vju.club.service.impl;

import com.vju.club.common.DirectiveConstants;

import com.vju.club.annotation.RequirePermission;
import com.vju.club.common.UserConstants;
import com.vju.club.dto.response.ClubStatisticsResponse;
import com.vju.club.dto.response.SystemStatisticsResponse;
import com.vju.club.entity.Club;
import com.vju.club.error.ApiException;
import com.vju.club.repository.ClubRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.StatisticsService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Types;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class StatisticsServiceImpl implements StatisticsService {
    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final NamedParameterJdbcTemplate jdbc;
    private final ClubRepository clubRepository;
    private final PermissionAuthorizationService authorizationService;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    @RequirePermission(UserConstants.PERMISSION_VIEW)
    public SystemStatisticsResponse getSystemStatistics(Actor actor) {
        OffsetDateTime now = OffsetDateTime.now(clock);

        Map<String, Object> userCounts = jdbc.getJdbcOperations().queryForMap("""
                SELECT COUNT(*) AS total_users,
                       COUNT(*) FILTER (WHERE status = 'ACTIVE') AS active_users,
                       COUNT(*) FILTER (WHERE status = 'LOCKED') AS locked_users,
                       COUNT(*) FILTER (WHERE status = 'INACTIVE') AS inactive_users,
                       COUNT(*) FILTER (WHERE anonymized_at IS NOT NULL) AS anonymized_users
                FROM users
                """);

        Map<String, Object> clubCounts = jdbc.getJdbcOperations().queryForMap("""
                SELECT COUNT(*) AS total_clubs,
                       COUNT(*) FILTER (WHERE status = 'ACTIVE') AS active_clubs,
                       COUNT(*) FILTER (WHERE status = 'INACTIVE') AS inactive_clubs
                FROM clubs
                WHERE code <> ?
                """, DirectiveConstants.DOAN_VJU_CODE);

        List<SystemStatisticsResponse.RoleCountItem> roleBreakdown = jdbc.getJdbcOperations().query("""
                SELECT r.code AS role_code,
                       r.name AS role_name,
                       r.scope AS role_scope,
                       COUNT(ur.id) AS assignment_count,
                       COUNT(DISTINCT ur.user_id) AS distinct_users
                FROM roles r
                LEFT JOIN user_roles ur ON ur.role_id = r.id AND ur.revoked_at IS NULL
                WHERE r.active = TRUE
                GROUP BY r.id, r.code, r.name, r.scope
                ORDER BY r.system DESC, r.code ASC
                """, (rs, rowNum) -> new SystemStatisticsResponse.RoleCountItem(
                rs.getString("role_code"),
                rs.getString("role_name"),
                rs.getString("role_scope"),
                rs.getLong("assignment_count"),
                rs.getLong("distinct_users")
        ));

        return new SystemStatisticsResponse(
                asLong(userCounts.get("total_users")),
                asLong(userCounts.get("active_users")),
                asLong(userCounts.get("locked_users")),
                asLong(userCounts.get("inactive_users")),
                asLong(userCounts.get("anonymized_users")),
                asLong(clubCounts.get("total_clubs")),
                asLong(clubCounts.get("active_clubs")),
                asLong(clubCounts.get("inactive_clubs")),
                roleBreakdown,
                now
        );
    }

    @Override
    @Transactional(readOnly = true)
    public ClubStatisticsResponse getClubStatistics(Actor actor, UUID clubId, OffsetDateTime from, OffsetDateTime to) {
        Club club = clubRepository.findById(clubId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CLUB_NOT_FOUND", "Club not found"));
        boolean allowed = authorizationService.hasPermission(actor, "club.view", clubId, null)
                || authorizationService.hasPermission(actor, "member.view", clubId, null);
        if (!allowed) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PERMISSION_DENIED", "Permission denied");
        }
        if (from != null && to != null && from.isAfter(to)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TIME_RANGE", "Start time must not be after end time");
        }

        OffsetDateTime now = OffsetDateTime.now(clock);
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("clubId", clubId, Types.OTHER)
                .addValue("hasFrom", from != null, Types.BOOLEAN)
                .addValue("fromTime", from != null ? from : now, Types.TIMESTAMP_WITH_TIMEZONE)
                .addValue("hasTo", to != null, Types.BOOLEAN)
                .addValue("toTime", to != null ? to : now, Types.TIMESTAMP_WITH_TIMEZONE)
                .addValue("now", now, Types.TIMESTAMP_WITH_TIMEZONE);

        Map<String, Object> clubBase = jdbc.queryForMap("""
                SELECT (SELECT COUNT(*) FROM memberships m WHERE m.club_id = :clubId AND m.status = 'ACTIVE') AS active_members,
                       (SELECT COUNT(*) FROM memberships m WHERE m.club_id = :clubId AND m.status = 'SUSPENDED') AS suspended_members,
                       (SELECT COUNT(*) FROM memberships m WHERE m.club_id = :clubId AND m.status = 'LEFT') AS left_members,
                       (SELECT COUNT(*) FROM departments d WHERE d.club_id = :clubId AND d.status = 'ACTIVE') AS active_departments,
                       (SELECT COUNT(*) FROM club_applications a WHERE a.club_id = :clubId AND a.status = 'PENDING') AS pending_applications,
                       (SELECT COUNT(*) FROM documents doc WHERE doc.club_id = :clubId AND doc.deleted = FALSE) AS live_documents,
                       (SELECT COALESCE(SUM(doc.size_bytes), 0) FROM documents doc WHERE doc.club_id = :clubId AND doc.deleted = FALSE) AS total_document_bytes,
                       (SELECT COUNT(*) FROM chat_channels ch WHERE ch.club_id = :clubId) AS chat_channels,
                       (SELECT COUNT(*) FROM club_followers cf WHERE cf.club_id = :clubId) AS followers_count,
                       (SELECT COUNT(*) FROM club_invitations ci
                        WHERE ci.club_id = :clubId
                          AND (:hasFrom = FALSE OR ci.created_at >= :fromTime)
                          AND (:hasTo = FALSE OR ci.created_at <= :toTime)) AS invitations_sent
                """, params);

        Map<String, Object> applicationCounts = jdbc.queryForMap("""
                SELECT COUNT(*) AS applications_submitted,
                       COUNT(*) FILTER (WHERE a.status = 'PENDING') AS period_pending,
                       COUNT(*) FILTER (WHERE a.status = 'APPROVED') AS approved_applications,
                       COUNT(*) FILTER (WHERE a.status = 'REJECTED') AS rejected_applications,
                       COUNT(*) FILTER (WHERE a.status = 'CANCELLED') AS cancelled_applications,
                       COUNT(*) FILTER (WHERE a.interview_at IS NOT NULL) AS interviews_scheduled,
                       COUNT(*) FILTER (WHERE a.interview_rsvp_status = 'CONFIRMED') AS interviews_confirmed
                FROM club_applications a
                WHERE a.club_id = :clubId
                  AND (:hasFrom = FALSE OR a.created_at >= :fromTime)
                  AND (:hasTo = FALSE OR a.created_at <= :toTime)
                """, params);

        Map<String, Object> eventCounts = jdbc.queryForMap("""
                SELECT COUNT(*) FILTER (WHERE e.status <> 'DRAFT') AS total_events,
                       COUNT(*) FILTER (WHERE e.status = 'DRAFT') AS draft_events,
                       COUNT(*) FILTER (WHERE e.status = 'OPEN_REGISTRATION') AS open_events,
                       COUNT(*) FILTER (WHERE e.status = 'CLOSED_REGISTRATION') AS closed_registration_events,
                       COUNT(*) FILTER (WHERE e.status = 'COMPLETED') AS completed_events,
                       COUNT(*) FILTER (WHERE e.status = 'CANCELLED') AS cancelled_events
                FROM events e
                WHERE e.club_id = :clubId
                  AND (:hasFrom = FALSE OR e.start_time >= :fromTime)
                  AND (:hasTo = FALSE OR e.start_time <= :toTime)
                """, params);

        Map<String, Object> registrationCounts = jdbc.queryForMap("""
                SELECT COUNT(DISTINCT r.user_id) FILTER (WHERE r.status = 'REGISTERED' AND e.status NOT IN ('DRAFT', 'CANCELLED')) AS unique_participants,
                       COUNT(r.id) FILTER (WHERE r.status = 'REGISTERED' AND e.status NOT IN ('DRAFT', 'CANCELLED')) AS active_registrations,
                       COUNT(r.id) FILTER (WHERE r.status = 'REGISTERED' AND e.status NOT IN ('DRAFT', 'CANCELLED') AND e.start_time <= now()) AS started_registrations,
                       COUNT(r.id) FILTER (WHERE r.status = 'REGISTERED' AND r.participant_type IN ('MEMBER', 'ORGANIZER') AND e.status NOT IN ('DRAFT', 'CANCELLED')) AS member_registrations,
                       COUNT(r.id) FILTER (WHERE r.status = 'REGISTERED' AND r.participant_type IN ('CTV', 'ATTENDEE') AND e.status NOT IN ('DRAFT', 'CANCELLED')) AS ctv_registrations,
                       COUNT(r.id) FILTER (WHERE r.status = 'CANCELLED' AND e.status <> 'DRAFT') AS cancelled_registrations
                FROM events e
                LEFT JOIN event_registrations r ON r.event_id = e.id
                WHERE e.club_id = :clubId
                  AND (:hasFrom = FALSE OR e.start_time >= :fromTime)
                  AND (:hasTo = FALSE OR e.start_time <= :toTime)
                """, params);

        Map<String, Object> attendanceCounts = jdbc.queryForMap("""
                SELECT COUNT(a.id) FILTER (
                           WHERE e.status NOT IN ('DRAFT', 'CANCELLED')
                             AND a.status IN ('PRESENT', 'LATE')
                             AND (r.id IS NULL OR r.status = 'REGISTERED')
                       ) AS attended_count,
                       COUNT(a.id) FILTER (
                           WHERE e.status NOT IN ('DRAFT', 'CANCELLED')
                             AND a.status IN ('PRESENT', 'LATE')
                             AND (
                                 (r.id IS NULL AND EXISTS (
                                     SELECT 1 FROM memberships m
                                     WHERE m.user_id = a.user_id AND m.club_id = e.club_id AND m.status = 'ACTIVE'
                                 ))
                                 OR (r.status = 'REGISTERED' AND r.participant_type IN ('MEMBER', 'ORGANIZER'))
                             )
                       ) AS member_attended,
                       COUNT(a.id) FILTER (
                           WHERE e.status NOT IN ('DRAFT', 'CANCELLED')
                             AND a.status IN ('PRESENT', 'LATE')
                             AND (
                                 (r.id IS NULL AND NOT EXISTS (
                                     SELECT 1 FROM memberships m
                                     WHERE m.user_id = a.user_id AND m.club_id = e.club_id AND m.status = 'ACTIVE'
                                 ))
                                 OR (r.status = 'REGISTERED' AND r.participant_type IN ('CTV', 'ATTENDEE'))
                             )
                       ) AS ctv_attended,
                       COUNT(a.id) FILTER (
                           WHERE e.status NOT IN ('DRAFT', 'CANCELLED')
                             AND a.status IN ('ABSENT', 'EXCUSED')
                             AND (r.id IS NULL OR r.status = 'REGISTERED')
                       ) AS absent_or_excused_count
                FROM events e
                LEFT JOIN event_attendances a ON a.event_id = e.id
                LEFT JOIN event_registrations r ON r.event_id = a.event_id AND r.user_id = a.user_id
                WHERE e.club_id = :clubId
                  AND (:hasFrom = FALSE OR e.start_time >= :fromTime)
                  AND (:hasTo = FALSE OR e.start_time <= :toTime)
                """, params);

        Map<String, Object> taskCounts = jdbc.queryForMap("""
                SELECT COUNT(*) FILTER (WHERE t.status IN ('TODO', 'IN_PROGRESS', 'DONE', 'OVERDUE')) AS open_tasks,
                       COUNT(*) FILTER (WHERE t.status = 'TODO') AS todo_tasks,
                       COUNT(*) FILTER (WHERE t.status = 'IN_PROGRESS') AS in_progress_tasks,
                       COUNT(*) FILTER (WHERE t.status = 'DONE') AS review_pending_tasks,
                       COUNT(*) FILTER (
                           WHERE t.status = 'OVERDUE'
                              OR (t.status IN ('TODO', 'IN_PROGRESS') AND t.deadline < :now)
                       ) AS overdue_tasks,
                       COUNT(*) FILTER (WHERE t.status = 'COMPLETED') AS completed_tasks,
                       COUNT(*) FILTER (WHERE t.status = 'CANCELLED') AS cancelled_tasks
                FROM tasks t
                WHERE t.club_id = :clubId
                  AND (:hasFrom = FALSE OR t.created_at >= :fromTime)
                  AND (:hasTo = FALSE OR t.created_at <= :toTime)
                """, params);

        Map<String, Object> certificateCounts = jdbc.queryForMap("""
                SELECT COUNT(*) FILTER (WHERE ec.status = 'ISSUED') AS issued_certificates,
                       COUNT(*) FILTER (WHERE ec.status = 'ISSUED' AND ec.acknowledged_at IS NOT NULL) AS acknowledged_certificates,
                       COUNT(*) FILTER (WHERE ec.status = 'ISSUED' AND ec.acknowledged_at IS NULL) AS pending_acknowledge_certificates,
                       COUNT(*) FILTER (WHERE ec.status = 'REVOKED') AS revoked_certificates
                FROM event_certificates ec
                WHERE ec.club_id = :clubId
                  AND (:hasFrom = FALSE OR ec.issued_at >= :fromTime)
                  AND (:hasTo = FALSE OR ec.issued_at <= :toTime)
                """, params);

        List<ClubStatisticsResponse.DepartmentStatsItem> departmentBreakdown = jdbc.query("""
                SELECT d.id AS department_id,
                       d.name AS department_name,
                       d.status AS department_status,
                       (SELECT COUNT(*)
                        FROM department_members dm
                        JOIN memberships m ON m.id = dm.membership_id AND m.club_id = dm.club_id
                        WHERE dm.department_id = d.id AND m.status = 'ACTIVE') AS active_members,
                       (SELECT COUNT(*)
                        FROM club_applications ca
                        WHERE ca.club_id = :clubId
                          AND ca.preferred_department_id = d.id
                          AND (:hasFrom = FALSE OR ca.created_at >= :fromTime)
                          AND (:hasTo = FALSE OR ca.created_at <= :toTime)) AS first_choice_applications,
                       (SELECT COUNT(*)
                        FROM club_applications ca
                        WHERE ca.club_id = :clubId
                          AND ca.secondary_department_id = d.id
                          AND (:hasFrom = FALSE OR ca.created_at >= :fromTime)
                          AND (:hasTo = FALSE OR ca.created_at <= :toTime)) AS second_choice_applications,
                       (SELECT COUNT(*)
                        FROM tasks t
                        WHERE t.club_id = :clubId
                          AND t.department_id = d.id
                          AND t.status IN ('TODO', 'IN_PROGRESS', 'DONE', 'OVERDUE')
                          AND (:hasFrom = FALSE OR t.created_at >= :fromTime)
                          AND (:hasTo = FALSE OR t.created_at <= :toTime)) AS open_tasks,
                       (SELECT COUNT(*)
                        FROM tasks t
                        WHERE t.club_id = :clubId
                          AND t.department_id = d.id
                          AND t.status = 'COMPLETED'
                          AND (:hasFrom = FALSE OR t.created_at >= :fromTime)
                          AND (:hasTo = FALSE OR t.created_at <= :toTime)) AS completed_tasks
                FROM departments d
                WHERE d.club_id = :clubId
                ORDER BY (d.status = 'ACTIVE') DESC, active_members DESC, d.name ASC
                """, params, (rs, rowNum) -> new ClubStatisticsResponse.DepartmentStatsItem(
                UUID.fromString(rs.getString("department_id")),
                rs.getString("department_name"),
                rs.getString("department_status"),
                rs.getLong("active_members"),
                rs.getLong("first_choice_applications"),
                rs.getLong("second_choice_applications"),
                rs.getLong("open_tasks"),
                rs.getLong("completed_tasks")
        ));

        Map<String, Object> financeCounts = jdbc.queryForMap("""
                SELECT COALESCE(SUM(tx.amount_vnd) FILTER (WHERE tx.tx_type = 'INCOME'), 0) AS finance_total_income,
                       COALESCE(SUM(tx.amount_vnd) FILTER (WHERE tx.tx_type = 'EXPENSE'), 0) AS finance_total_expense
                FROM club_finance_transactions tx
                WHERE tx.club_id = :clubId
                  AND tx.status = 'APPROVED'
                  AND (:hasFrom = FALSE OR tx.occurred_at >= :fromTime)
                  AND (:hasTo = FALSE OR tx.occurred_at <= :toTime)
                """, params);

        YearMonth endMonth = YearMonth.from((to != null ? to : now).atZoneSameInstant(VN_ZONE));
        YearMonth startMonth = endMonth.minusMonths(5);
        MapSqlParameterSource monthlyParams = new MapSqlParameterSource()
                .addValue("clubId", clubId, Types.OTHER)
                .addValue("monthlyFrom", startMonth.atDay(1).atStartOfDay(VN_ZONE).toOffsetDateTime(), Types.TIMESTAMP_WITH_TIMEZONE)
                .addValue("monthlyTo", endMonth.plusMonths(1).atDay(1).atStartOfDay(VN_ZONE).toOffsetDateTime(), Types.TIMESTAMP_WITH_TIMEZONE);

        List<ClubStatisticsResponse.MonthlyActivityItem> rawMonthly = jdbc.query("""
                SELECT to_char(e.start_time AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM') AS month_key,
                       COUNT(DISTINCT e.id) AS events_count,
                       COUNT(a.id) FILTER (
                           WHERE a.status IN ('PRESENT', 'LATE')
                             AND (r.id IS NULL OR r.status = 'REGISTERED')
                       ) AS attendance_count
                FROM events e
                LEFT JOIN event_attendances a ON a.event_id = e.id
                LEFT JOIN event_registrations r ON r.event_id = a.event_id AND r.user_id = a.user_id
                WHERE e.club_id = :clubId
                  AND e.status NOT IN ('DRAFT', 'CANCELLED')
                  AND e.start_time >= :monthlyFrom
                  AND e.start_time < :monthlyTo
                GROUP BY month_key
                """, monthlyParams, (rs, rowNum) -> new ClubStatisticsResponse.MonthlyActivityItem(
                rs.getString("month_key"),
                rs.getLong("events_count"),
                rs.getLong("attendance_count")
        ));

        Map<String, ClubStatisticsResponse.MonthlyActivityItem> monthlyByKey = new HashMap<>();
        for (ClubStatisticsResponse.MonthlyActivityItem item : rawMonthly) {
            monthlyByKey.put(item.month(), item);
        }
        List<ClubStatisticsResponse.MonthlyActivityItem> monthlyActivity = new ArrayList<>(6);
        for (int i = 0; i < 6; i++) {
            String key = startMonth.plusMonths(i).toString();
            monthlyActivity.add(monthlyByKey.getOrDefault(key, new ClubStatisticsResponse.MonthlyActivityItem(key, 0L, 0L)));
        }

        List<ClubStatisticsResponse.TopActiveMemberItem> topActiveMembers = jdbc.query("""
                WITH member_scores AS (
                    SELECT u.id AS user_id,
                           u.full_name AS full_name,
                           u.student_code AS student_code,
                           COALESCE((
                               SELECT COUNT(DISTINCT e.id)
                               FROM event_attendances a
                               JOIN events e ON e.id = a.event_id
                               LEFT JOIN event_registrations r ON r.event_id = a.event_id AND r.user_id = a.user_id
                               WHERE e.club_id = :clubId
                                 AND e.status NOT IN ('DRAFT', 'CANCELLED')
                                 AND a.user_id = m.user_id
                                 AND a.status IN ('PRESENT', 'LATE')
                                 AND (r.id IS NULL OR r.status = 'REGISTERED')
                                 AND (:hasFrom = FALSE OR e.start_time >= :fromTime)
                                 AND (:hasTo = FALSE OR e.start_time <= :toTime)
                           ), 0) AS attended_events,
                           COALESCE((
                               SELECT COUNT(*)
                               FROM tasks t
                               WHERE t.club_id = :clubId
                                 AND t.assignee_id = m.user_id
                                 AND t.status = 'COMPLETED'
                                 AND (:hasFrom = FALSE OR t.created_at >= :fromTime)
                                 AND (:hasTo = FALSE OR t.created_at <= :toTime)
                           ), 0) AS completed_tasks
                    FROM memberships m
                    JOIN users u ON u.id = m.user_id
                    WHERE m.club_id = :clubId
                      AND m.status = 'ACTIVE'
                )
                SELECT user_id,
                       full_name,
                       student_code,
                       attended_events,
                       completed_tasks,
                       (attended_events * 2 + completed_tasks) AS score
                FROM member_scores
                WHERE (attended_events * 2 + completed_tasks) > 0
                ORDER BY score DESC, attended_events DESC, completed_tasks DESC, full_name ASC
                LIMIT 5
                """, params, (rs, rowNum) -> new ClubStatisticsResponse.TopActiveMemberItem(
                UUID.fromString(rs.getString("user_id")),
                rs.getString("full_name"),
                rs.getString("student_code"),
                rs.getLong("attended_events"),
                rs.getLong("completed_tasks"),
                rs.getLong("score")
        ));

        long financeTotalIncome = asLong(financeCounts.get("finance_total_income"));
        long financeTotalExpense = asLong(financeCounts.get("finance_total_expense"));
        long financeBalance = financeTotalIncome - financeTotalExpense;

        long approvedApps = asLong(applicationCounts.get("approved_applications"));
        long rejectedApps = asLong(applicationCounts.get("rejected_applications"));
        int approvalRate = percent(approvedApps, approvedApps + rejectedApps);

        long attendedCount = asLong(attendanceCounts.get("attended_count"));
        long absentOrExcusedCount = asLong(attendanceCounts.get("absent_or_excused_count"));
        long startedRegistrations = asLong(registrationCounts.get("started_registrations"));
        // Registrations nobody has marked yet count as not present; future events are not due yet.
        // Walk-in check-ins without a registration can push attended above the registrations, hence the cap.
        int attendanceRate = Math.min(100, percent(attendedCount, startedRegistrations));

        long openTasks = asLong(taskCounts.get("open_tasks"));
        long completedTasks = asLong(taskCounts.get("completed_tasks"));
        int taskCompletionRate = percent(completedTasks, openTasks + completedTasks);

        long issuedCertificates = asLong(certificateCounts.get("issued_certificates"));
        long acknowledgedCertificates = asLong(certificateCounts.get("acknowledged_certificates"));
        long pendingAcknowledgeCertificates = asLong(certificateCounts.get("pending_acknowledge_certificates"));
        long revokedCertificates = asLong(certificateCounts.get("revoked_certificates"));
        int certificateAcknowledgementRate = percent(acknowledgedCertificates, issuedCertificates);

        return new ClubStatisticsResponse(
                club.getId(),
                club.getCode(),
                club.getName(),
                from,
                to,
                asLong(clubBase.get("active_members")),
                asLong(clubBase.get("suspended_members")),
                asLong(clubBase.get("left_members")),
                asLong(clubBase.get("active_departments")),
                asLong(clubBase.get("pending_applications")),
                asLong(applicationCounts.get("applications_submitted")),
                asLong(applicationCounts.get("period_pending")),
                approvedApps,
                rejectedApps,
                asLong(applicationCounts.get("cancelled_applications")),
                approvalRate,
                asLong(eventCounts.get("total_events")),
                asLong(eventCounts.get("draft_events")),
                asLong(eventCounts.get("open_events")),
                asLong(eventCounts.get("closed_registration_events")),
                asLong(eventCounts.get("completed_events")),
                asLong(eventCounts.get("cancelled_events")),
                asLong(registrationCounts.get("unique_participants")),
                asLong(registrationCounts.get("active_registrations")),
                startedRegistrations,
                asLong(registrationCounts.get("member_registrations")),
                asLong(registrationCounts.get("ctv_registrations")),
                asLong(registrationCounts.get("cancelled_registrations")),
                attendedCount,
                asLong(attendanceCounts.get("member_attended")),
                asLong(attendanceCounts.get("ctv_attended")),
                absentOrExcusedCount,
                attendanceRate,
                openTasks,
                asLong(taskCounts.get("todo_tasks")),
                asLong(taskCounts.get("in_progress_tasks")),
                asLong(taskCounts.get("review_pending_tasks")),
                asLong(taskCounts.get("overdue_tasks")),
                completedTasks,
                asLong(taskCounts.get("cancelled_tasks")),
                taskCompletionRate,
                asLong(clubBase.get("live_documents")),
                asLong(clubBase.get("total_document_bytes")),
                asLong(clubBase.get("chat_channels")),
                issuedCertificates,
                acknowledgedCertificates,
                pendingAcknowledgeCertificates,
                revokedCertificates,
                certificateAcknowledgementRate,
                departmentBreakdown,
                asLong(clubBase.get("followers_count")),
                asLong(clubBase.get("invitations_sent")),
                asLong(applicationCounts.get("interviews_scheduled")),
                asLong(applicationCounts.get("interviews_confirmed")),
                financeBalance,
                financeTotalIncome,
                financeTotalExpense,
                monthlyActivity,
                topActiveMembers,
                now
        );
    }

    private static long asLong(Object value) {
        return value instanceof Number n ? n.longValue() : 0L;
    }

    private static int percent(long numerator, long denominator) {
        if (denominator <= 0 || numerator <= 0) return 0;
        return (int) Math.round(numerator * 100.0 / denominator);
    }
}
