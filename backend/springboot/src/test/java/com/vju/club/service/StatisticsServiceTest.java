package com.vju.club.service;

import com.vju.club.dto.response.ClubStatisticsResponse;
import com.vju.club.entity.Club;
import com.vju.club.error.ApiException;
import com.vju.club.repository.ClubRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.PermissionAuthorizationService;
import com.vju.club.service.impl.StatisticsServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StatisticsServiceTest {
    @Mock private NamedParameterJdbcTemplate jdbc;
    @Mock private ClubRepository clubRepository;
    @Mock private PermissionAuthorizationService authorizationService;

    private StatisticsServiceImpl service;
    private Clock fixedClock;

    @BeforeEach
    void setUp() {
        fixedClock = Clock.fixed(Instant.parse("2026-12-09T10:00:00Z"), ZoneOffset.UTC);
        service = new StatisticsServiceImpl(jdbc, clubRepository, authorizationService, fixedClock);
    }

    @Test
    @SuppressWarnings("unchecked")
    void getClubStatisticsComputesExtendedMetricsMonthlySeriesAndTopMembers() {
        UUID clubId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        UUID topMemberId = UUID.randomUUID();

        Club club = new Club();
        club.setId(clubId);
        club.setCode("ARC");
        club.setName("VJU Robotics Club");

        when(clubRepository.findById(clubId)).thenReturn(Optional.of(club));
        when(authorizationService.hasPermission(any(), anyString(), any(), any())).thenReturn(true);

        when(jdbc.queryForMap(contains("followers_count"), any(SqlParameterSource.class)))
                .thenReturn(Map.ofEntries(
                        Map.entry("active_members", 24L),
                        Map.entry("suspended_members", 1L),
                        Map.entry("left_members", 3L),
                        Map.entry("active_departments", 3L),
                        Map.entry("pending_applications", 4L),
                        Map.entry("live_documents", 10L),
                        Map.entry("total_document_bytes", 2048L),
                        Map.entry("chat_channels", 4L),
                        Map.entry("followers_count", 85L),
                        Map.entry("invitations_sent", 30L)
                ));

        when(jdbc.queryForMap(contains("interviews_scheduled"), any(SqlParameterSource.class)))
                .thenReturn(Map.of(
                        "applications_submitted", 20L,
                        "period_pending", 4L,
                        "approved_applications", 10L,
                        "rejected_applications", 5L,
                        "cancelled_applications", 1L,
                        "interviews_scheduled", 12L,
                        "interviews_confirmed", 9L
                ));

        when(jdbc.queryForMap(contains("closed_registration_events"), any(SqlParameterSource.class)))
                .thenReturn(Map.of(
                        "total_events", 6L,
                        "draft_events", 1L,
                        "open_events", 2L,
                        "closed_registration_events", 1L,
                        "completed_events", 3L,
                        "cancelled_events", 0L
                ));

        when(jdbc.queryForMap(contains("unique_participants"), any(SqlParameterSource.class)))
                .thenReturn(Map.of(
                        "unique_participants", 18L,
                        "active_registrations", 40L,
                        "member_registrations", 30L,
                        "ctv_registrations", 10L,
                        "cancelled_registrations", 2L
                ));

        when(jdbc.queryForMap(contains("absent_or_excused_count"), any(SqlParameterSource.class)))
                .thenReturn(Map.of(
                        "attended_count", 36L,
                        "member_attended", 28L,
                        "ctv_attended", 8L,
                        "absent_or_excused_count", 4L
                ));

        when(jdbc.queryForMap(contains("review_pending_tasks"), any(SqlParameterSource.class)))
                .thenReturn(Map.of(
                        "open_tasks", 5L,
                        "todo_tasks", 2L,
                        "in_progress_tasks", 2L,
                        "review_pending_tasks", 1L,
                        "overdue_tasks", 1L,
                        "completed_tasks", 15L,
                        "cancelled_tasks", 0L
                ));

        when(jdbc.queryForMap(contains("issued_certificates"), any(SqlParameterSource.class)))
                .thenReturn(Map.of(
                        "issued_certificates", 10L,
                        "acknowledged_certificates", 8L,
                        "pending_acknowledge_certificates", 2L,
                        "revoked_certificates", 0L
                ));

        when(jdbc.queryForMap(contains("club_finance_transactions"), any(SqlParameterSource.class)))
                .thenReturn(Map.of(
                        "finance_total_income", 5_500_000L,
                        "finance_total_expense", 2_000_000L
                ));

        when(jdbc.query(contains("FROM departments d"), any(SqlParameterSource.class), any(RowMapper.class)))
                .thenReturn(List.of());

        when(jdbc.query(contains("month_key"), any(SqlParameterSource.class), any(RowMapper.class)))
                .thenReturn(List.of(
                        new ClubStatisticsResponse.MonthlyActivityItem("2026-10", 2L, 35L),
                        new ClubStatisticsResponse.MonthlyActivityItem("2026-12", 1L, 18L)
                ));

        when(jdbc.query(contains("member_scores"), any(SqlParameterSource.class), any(RowMapper.class)))
                .thenReturn(List.of(
                        new ClubStatisticsResponse.TopActiveMemberItem(topMemberId, "Nguyen Van A", "22010001", 4L, 5L, 13L)
                ));

        ClubStatisticsResponse resp = service.getClubStatistics(new Actor(userId), clubId, null, null);

        assertThat(resp.followersCount()).isEqualTo(85L);
        assertThat(resp.invitationsSent()).isEqualTo(30L);
        assertThat(resp.interviewsScheduled()).isEqualTo(12L);
        assertThat(resp.interviewsConfirmed()).isEqualTo(9L);
        assertThat(resp.financeTotalIncome()).isEqualTo(5_500_000L);
        assertThat(resp.financeTotalExpense()).isEqualTo(2_000_000L);
        assertThat(resp.financeBalance()).isEqualTo(3_500_000L);

        // Always returns 6 contiguous months ending in 2026-12 (VN timezone)
        assertThat(resp.monthlyActivity()).hasSize(6);
        assertThat(resp.monthlyActivity().get(0)).isEqualTo(new ClubStatisticsResponse.MonthlyActivityItem("2026-07", 0L, 0L));
        assertThat(resp.monthlyActivity().get(3)).isEqualTo(new ClubStatisticsResponse.MonthlyActivityItem("2026-10", 2L, 35L));
        assertThat(resp.monthlyActivity().get(5)).isEqualTo(new ClubStatisticsResponse.MonthlyActivityItem("2026-12", 1L, 18L));

        assertThat(resp.topActiveMembers()).containsExactly(
                new ClubStatisticsResponse.TopActiveMemberItem(topMemberId, "Nguyen Van A", "22010001", 4L, 5L, 13L)
        );
    }

    @Test
    void getClubStatisticsRejectsForbiddenAndInvalidRange() {
        UUID clubId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        Club club = new Club();
        club.setId(clubId);
        when(clubRepository.findById(clubId)).thenReturn(Optional.of(club));
        when(authorizationService.hasPermission(any(), anyString(), any(), any())).thenReturn(false);

        assertThatThrownBy(() -> service.getClubStatistics(new Actor(userId), clubId, null, null))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Permission denied");

        when(authorizationService.hasPermission(any(), anyString(), any(), any())).thenReturn(true);
        OffsetDateTime later = OffsetDateTime.parse("2026-12-10T00:00:00Z");
        OffsetDateTime earlier = OffsetDateTime.parse("2026-12-01T00:00:00Z");
        assertThatThrownBy(() -> service.getClubStatistics(new Actor(userId), clubId, later, earlier))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Start time must not be after end time");
    }
}
