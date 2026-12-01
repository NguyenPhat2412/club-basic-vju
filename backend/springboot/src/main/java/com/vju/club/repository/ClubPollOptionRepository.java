package com.vju.club.repository;

import com.vju.club.entity.ClubPollOption;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface ClubPollOptionRepository extends JpaRepository<ClubPollOption, UUID> {
    List<ClubPollOption> findByPoll_IdOrderBySortOrderAscIdAsc(UUID pollId);

    List<ClubPollOption> findByPoll_IdInOrderBySortOrderAscIdAsc(Collection<UUID> pollIds);
}
