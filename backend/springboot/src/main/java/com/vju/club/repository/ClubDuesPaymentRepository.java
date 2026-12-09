package com.vju.club.repository;

import com.vju.club.entity.ClubDuesPayment;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClubDuesPaymentRepository extends JpaRepository<ClubDuesPayment, UUID> {
    interface CycleStatsProjection {
        UUID getCycleId();

        long getTotalMembers();

        long getPaidCount();

        long getTotalCollected();
    }

    @EntityGraph(attributePaths = {"user", "membership"})
    List<ClubDuesPayment> findByCycle_IdAndClubId(UUID cycleId, UUID clubId);

    @EntityGraph(attributePaths = {"user", "membership", "cycle"})
    Optional<ClubDuesPayment> findByIdAndCycle_IdAndClubId(UUID id, UUID cycleId, UUID clubId);

    @EntityGraph(attributePaths = {"user"})
    List<ClubDuesPayment> findByCycle_IdAndClubIdAndStatus(UUID cycleId, UUID clubId, String status);

    @Query("""
            SELECT p.cycle.id AS cycleId,
                   COUNT(p.id) AS totalMembers,
                   COALESCE(SUM(CASE WHEN p.status = 'PAID' THEN 1L ELSE 0L END), 0L) AS paidCount,
                   COALESCE(SUM(CASE WHEN p.status = 'PAID' THEN p.amount ELSE 0L END), 0L) AS totalCollected
            FROM ClubDuesPayment p
            WHERE p.clubId = :clubId
            GROUP BY p.cycle.id
            """)
    List<CycleStatsProjection> summarizeByClubId(@Param("clubId") UUID clubId);
}
