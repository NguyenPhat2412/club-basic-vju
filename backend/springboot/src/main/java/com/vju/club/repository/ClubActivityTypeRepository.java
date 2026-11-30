package com.vju.club.repository;

import com.vju.club.entity.ClubActivityType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClubActivityTypeRepository extends JpaRepository<ClubActivityType, UUID> {
    List<ClubActivityType> findByClub_IdOrderBySortOrderAscNameAscIdAsc(UUID clubId);

    Optional<ClubActivityType> findByClub_IdAndCodeIgnoreCase(UUID clubId, String code);

    Optional<ClubActivityType> findByIdAndClub_Id(UUID id, UUID clubId);

    boolean existsByClub_IdAndCodeIgnoreCase(UUID clubId, String code);

    boolean existsByClub_IdAndNameIgnoreCase(UUID clubId, String name);

    long countByClub_Id(UUID clubId);
}
