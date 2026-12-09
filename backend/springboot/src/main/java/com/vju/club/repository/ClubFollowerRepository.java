package com.vju.club.repository;

import com.vju.club.entity.ClubFollower;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface ClubFollowerRepository extends JpaRepository<ClubFollower, ClubFollower.Key> {
    boolean existsByClubIdAndUserId(UUID clubId, UUID userId);

    void deleteByClubIdAndUserId(UUID clubId, UUID userId);

    long countByClubId(UUID clubId);

    @Query("select f.clubId, count(f) from ClubFollower f where f.clubId in :clubIds group by f.clubId")
    List<Object[]> countGroupedByClubIds(@Param("clubIds") Collection<UUID> clubIds);
}
