package com.vju.club.repository;

import com.vju.club.entity.DirectiveClubAssignment;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DirectiveClubAssignmentRepository extends JpaRepository<DirectiveClubAssignment, UUID> {

    @EntityGraph(attributePaths = {"club", "linkedEvent", "directive"})
    List<DirectiveClubAssignment> findByDirective_IdOrderByCreatedAtAsc(UUID directiveId);

    @EntityGraph(attributePaths = {"club", "linkedEvent", "directive"})
    List<DirectiveClubAssignment> findByDirective_IdIn(Collection<UUID> directiveIds);

    @EntityGraph(attributePaths = {"club", "linkedEvent", "directive"})
    Optional<DirectiveClubAssignment> findByDirective_IdAndClub_Id(UUID directiveId, UUID clubId);

    @EntityGraph(attributePaths = {"club", "linkedEvent", "directive"})
    List<DirectiveClubAssignment> findByLinkedEvent_Id(UUID linkedEventId);

    boolean existsByDirective_IdAndClub_Id(UUID directiveId, UUID clubId);
}
