package com.vju.club.repository;

import com.vju.club.entity.ClubPollVote;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface ClubPollVoteRepository extends JpaRepository<ClubPollVote, UUID> {
    @EntityGraph(attributePaths = {"poll", "option", "user"})
    List<ClubPollVote> findByPoll_Id(UUID pollId);

    @EntityGraph(attributePaths = {"poll", "option", "user"})
    List<ClubPollVote> findByPoll_IdIn(Collection<UUID> pollIds);

    void deleteByPoll_IdAndUser_Id(UUID pollId, UUID userId);
}
