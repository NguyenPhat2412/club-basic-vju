package com.vju.club.repository;

import com.vju.club.entity.EventCoHost;
import com.vju.club.entity.EventCoHostId;
import com.vju.club.enums.CoHostStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface EventCoHostRepository extends JpaRepository<EventCoHost, EventCoHostId> {

    @EntityGraph(attributePaths = {"club"})
    List<EventCoHost> findByEventIdOrderByCreatedAtAsc(UUID eventId);

    @EntityGraph(attributePaths = {"club"})
    List<EventCoHost> findByEventIdIn(Collection<UUID> eventIds);

    @EntityGraph(attributePaths = {"club", "event", "event.club"})
    List<EventCoHost> findByClubIdAndStatusInOrderByCreatedAtDesc(UUID clubId, Collection<CoHostStatus> statuses);

    @EntityGraph(attributePaths = {"club", "event"})
    Optional<EventCoHost> findByEventIdAndClubId(UUID eventId, UUID clubId);

    boolean existsByEventIdAndClubIdAndStatus(UUID eventId, UUID clubId, CoHostStatus status);

    List<EventCoHost> findByEventIdAndStatus(UUID eventId, CoHostStatus status);
}
