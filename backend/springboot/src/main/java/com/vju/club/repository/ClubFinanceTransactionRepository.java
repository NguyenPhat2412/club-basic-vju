package com.vju.club.repository;

import com.vju.club.entity.ClubFinanceTransaction;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClubFinanceTransactionRepository extends JpaRepository<ClubFinanceTransaction, UUID> {
    @EntityGraph(attributePaths = {"club", "event", "recordedBy", "approvedBy"})
    List<ClubFinanceTransaction> findByClub_IdOrderByOccurredAtDescCreatedAtDesc(UUID clubId);

    @EntityGraph(attributePaths = {"club", "event", "recordedBy", "approvedBy"})
    Optional<ClubFinanceTransaction> findByIdAndClub_Id(UUID id, UUID clubId);
}
