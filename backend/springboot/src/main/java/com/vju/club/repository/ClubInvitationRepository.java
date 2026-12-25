package com.vju.club.repository;

import com.vju.club.entity.ClubInvitation;
import com.vju.club.enums.ClubInvitationStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface ClubInvitationRepository extends JpaRepository<ClubInvitation, UUID> {
    @EntityGraph(attributePaths = {"club", "department", "invitedBy", "acceptedUser"})
    Optional<ClubInvitation> findByTokenHash(String tokenHash);

    @EntityGraph(attributePaths = {"club", "department", "invitedBy", "acceptedUser"})
    Optional<ClubInvitation> findByIdAndClubId(UUID id, UUID clubId);

    @EntityGraph(attributePaths = {"club", "department", "invitedBy", "acceptedUser"})
    @Query("""
            SELECT i FROM ClubInvitation i
            WHERE i.club.id = :clubId
              AND (:status IS NULL OR i.status = :status)
            ORDER BY i.createdAt DESC
            """)
    Page<ClubInvitation> findByClubFiltered(
            @Param("clubId") UUID clubId,
            @Param("status") ClubInvitationStatus status,
            Pageable pageable);

    @Query("""
            SELECT i FROM ClubInvitation i
            WHERE i.club.id = :clubId
              AND LOWER(i.email) = LOWER(:email)
              AND i.status = com.vju.club.enums.ClubInvitationStatus.PENDING
            ORDER BY i.createdAt DESC
            """)
    Optional<ClubInvitation> findLatestPendingByClubAndEmail(
            @Param("clubId") UUID clubId,
            @Param("email") String email);
}
