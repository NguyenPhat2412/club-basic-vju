package com.vju.club.repository;

import com.vju.club.entity.ClubDuesCycle;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClubDuesCycleRepository extends JpaRepository<ClubDuesCycle, UUID> {
    List<ClubDuesCycle> findByClub_IdOrderByCreatedAtDesc(UUID clubId);

    Optional<ClubDuesCycle> findByIdAndClub_Id(UUID id, UUID clubId);
}
