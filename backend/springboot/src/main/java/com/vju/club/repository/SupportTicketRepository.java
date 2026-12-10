package com.vju.club.repository;

import com.vju.club.entity.SupportTicket;
import com.vju.club.enums.SupportTicketStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.Optional;
import java.util.UUID;

public interface SupportTicketRepository extends JpaRepository<SupportTicket, UUID>, JpaSpecificationExecutor<SupportTicket> {
    Optional<SupportTicket> findByTicketCode(String ticketCode);

    Page<SupportTicket> findByReporter_IdOrderByCreatedAtDesc(UUID reporterId, Pageable pageable);

    long countByReporter_IdAndStatusIn(UUID reporterId, Collection<SupportTicketStatus> statuses);

    long countByStatus(SupportTicketStatus status);

    @Query("SELECT COUNT(t) FROM SupportTicket t WHERE t.severity = com.vju.club.enums.SupportTicketSeverity.CRITICAL AND t.status IN :statuses")
    long countCriticalByStatusIn(@Param("statuses") Collection<SupportTicketStatus> statuses);
}
