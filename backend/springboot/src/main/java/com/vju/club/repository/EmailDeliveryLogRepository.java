package com.vju.club.repository;

import com.vju.club.entity.EmailDeliveryLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface EmailDeliveryLogRepository extends JpaRepository<EmailDeliveryLog, UUID> {
    Optional<EmailDeliveryLog> findByIdAndClubId(UUID id, UUID clubId);

    @Query("""
            SELECT l FROM EmailDeliveryLog l
            WHERE (:clubId IS NULL OR l.clubId = :clubId)
              AND (:status IS NULL OR l.status = :status)
              AND (:templateKey IS NULL OR l.templateKey = :templateKey)
            ORDER BY l.createdAt DESC
            """)
    Page<EmailDeliveryLog> searchLogs(
            @Param("clubId") UUID clubId,
            @Param("status") String status,
            @Param("templateKey") String templateKey,
            Pageable pageable);

    @Query("""
            SELECT l FROM EmailDeliveryLog l
            WHERE l.clubId = :clubId
              AND (:status IS NULL OR l.status = :status)
              AND (:templateKey IS NULL OR l.templateKey = :templateKey)
            ORDER BY l.createdAt DESC
            """)
    Page<EmailDeliveryLog> searchClubLogs(
            @Param("clubId") UUID clubId,
            @Param("status") String status,
            @Param("templateKey") String templateKey,
            Pageable pageable);
}
