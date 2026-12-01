package com.vju.club.repository;

import com.vju.club.entity.ClubMailConfig;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface ClubMailConfigRepository extends JpaRepository<ClubMailConfig, UUID> {
    Optional<ClubMailConfig> findByClub_Id(UUID clubId);
}
