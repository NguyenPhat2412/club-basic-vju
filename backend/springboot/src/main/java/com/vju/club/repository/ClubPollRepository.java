package com.vju.club.repository;

import com.vju.club.entity.ClubPoll;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClubPollRepository extends JpaRepository<ClubPoll, UUID> {
    @EntityGraph(attributePaths = {"club", "department", "createdByUser"})
    List<ClubPoll> findByClub_IdOrderByCreatedAtDesc(UUID clubId);

    @EntityGraph(attributePaths = {"club", "department", "createdByUser"})
    Optional<ClubPoll> findByIdAndClub_Id(UUID id, UUID clubId);
}
