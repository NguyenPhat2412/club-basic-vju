package com.vju.club.repository;

import com.vju.club.entity.Membership;
import com.vju.club.enums.MembershipStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MembershipRepository extends JpaRepository<Membership, UUID>, JpaSpecificationExecutor<Membership> {
    @Override
    @EntityGraph(attributePaths = {"user", "club"})
    Page<Membership> findAll(Specification<Membership> spec, Pageable pageable);

    Optional<Membership> findFirstByUser_IdAndClub_IdAndStatusNot(UUID userId, UUID clubId, MembershipStatus status);

    @EntityGraph(attributePaths = {"user", "club"})
    List<Membership> findByClub_IdAndStatusOrderByJoinedAtAsc(UUID clubId, MembershipStatus status);

    boolean existsByUser_IdAndClub_IdAndStatus(UUID userId, UUID clubId, MembershipStatus status);

    @Query("SELECT m.user.id FROM Membership m WHERE m.club.id = :clubId "
            + "AND m.status = com.vju.club.enums.MembershipStatus.ACTIVE "
            + "AND m.user.status = com.vju.club.enums.UserStatus.ACTIVE "
            + "AND m.user.anonymizedAt IS NULL")
    List<UUID> findActiveUserIdsByClubId(@Param("clubId") UUID clubId);

    /** Active members holding any of the permissions for the whole club; department grants do not count. */
    @Query(value = "SELECT DISTINCT m.user_id FROM memberships m JOIN users u ON u.id = m.user_id "
            + "JOIN effective_user_permissions e ON e.user_id = m.user_id "
            + "WHERE m.club_id = :clubId AND m.status = 'ACTIVE' AND u.status = 'ACTIVE' AND u.anonymized_at IS NULL "
            + "AND e.permission_key IN (:permissionKeys) "
            + "AND (e.scope = 'GLOBAL' OR (e.scope = 'CLUB' AND e.club_id = :clubId))", nativeQuery = true)
    List<UUID> findActiveUserIdsWithClubPermission(@Param("clubId") UUID clubId,
                                                   @Param("permissionKeys") java.util.Collection<String> permissionKeys);

    @Query("SELECT DISTINCT m.user.id FROM Membership m WHERE m.club.id IN :clubIds "
            + "AND m.status = com.vju.club.enums.MembershipStatus.ACTIVE "
            + "AND m.user.status = com.vju.club.enums.UserStatus.ACTIVE "
            + "AND m.user.anonymizedAt IS NULL")
    List<UUID> findActiveUserIdsByClubIds(@Param("clubIds") java.util.Collection<UUID> clubIds);

    @Query("SELECT m.club.id FROM Membership m WHERE m.user.id = :userId AND m.status = com.vju.club.enums.MembershipStatus.ACTIVE")
    List<UUID> findActiveClubIdsByUserId(@Param("userId") UUID userId);

    long countByUser_IdAndStatusNot(UUID userId, MembershipStatus status);
}
