package com.vju.club.repository;

import com.vju.club.entity.YouthUnionDirective;
import com.vju.club.enums.DirectiveStatus;
import com.vju.club.enums.EventSourceType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public interface YouthUnionDirectiveRepository extends JpaRepository<YouthUnionDirective, UUID> {

    @EntityGraph(attributePaths = {"ownerDepartment", "ownerUser", "campaignEvent", "attachmentDocument"})
    Optional<YouthUnionDirective> findWithRelationsById(UUID id);

    @EntityGraph(attributePaths = {"ownerDepartment", "ownerUser", "campaignEvent", "attachmentDocument"})
    @Query("""
            SELECT d FROM YouthUnionDirective d
            LEFT JOIN d.ownerDepartment od
            WHERE (:sourceType IS NULL OR d.sourceType = :sourceType)
              AND (:status IS NULL OR d.status = :status)
              AND (:academicTerm IS NULL OR d.academicTerm = :academicTerm)
              AND (:ownerDepartmentId IS NULL OR od.id = :ownerDepartmentId)
              AND (:clubId IS NULL OR EXISTS (
                    SELECT 1 FROM DirectiveClubAssignment a
                    WHERE a.directive.id = d.id AND a.club.id = :clubId
                  ))
            ORDER BY d.dueAt ASC, d.createdAt DESC
            """)
    Page<YouthUnionDirective> searchAll(
            @Param("sourceType") EventSourceType sourceType,
            @Param("status") DirectiveStatus status,
            @Param("academicTerm") String academicTerm,
            @Param("ownerDepartmentId") UUID ownerDepartmentId,
            @Param("clubId") UUID clubId,
            Pageable pageable
    );

    @EntityGraph(attributePaths = {"ownerDepartment", "ownerUser", "campaignEvent", "attachmentDocument"})
    @Query("""
            SELECT DISTINCT d FROM YouthUnionDirective d
            JOIN DirectiveClubAssignment a ON a.directive.id = d.id
            WHERE a.club.id IN :clubIds
              AND d.status <> com.vju.club.enums.DirectiveStatus.DRAFT
              AND (:sourceType IS NULL OR d.sourceType = :sourceType)
              AND (:status IS NULL OR d.status = :status)
              AND (:academicTerm IS NULL OR d.academicTerm = :academicTerm)
              AND (:clubId IS NULL OR a.club.id = :clubId)
            ORDER BY d.dueAt ASC, d.createdAt DESC
            """)
    Page<YouthUnionDirective> searchForClubs(
            @Param("clubIds") Set<UUID> clubIds,
            @Param("sourceType") EventSourceType sourceType,
            @Param("status") DirectiveStatus status,
            @Param("academicTerm") String academicTerm,
            @Param("clubId") UUID clubId,
            Pageable pageable
    );

    @EntityGraph(attributePaths = {"ownerDepartment", "ownerUser", "campaignEvent"})
    List<YouthUnionDirective> findByCampaignEvent_IdOrderByDueAtAsc(UUID campaignEventId);

    @EntityGraph(attributePaths = {"ownerDepartment", "ownerUser"})
    @Query("""
            SELECT d FROM YouthUnionDirective d
            WHERE (:sourceType IS NULL OR d.sourceType = :sourceType)
              AND (:academicTerm IS NULL OR d.academicTerm = :academicTerm)
              AND d.status <> com.vju.club.enums.DirectiveStatus.DRAFT
            ORDER BY d.dueAt ASC
            """)
    List<YouthUnionDirective> findForReport(
            @Param("sourceType") EventSourceType sourceType,
            @Param("academicTerm") String academicTerm
    );
}
