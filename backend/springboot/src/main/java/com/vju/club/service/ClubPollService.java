package com.vju.club.service;

import com.vju.club.dto.request.CastPollVoteRequest;
import com.vju.club.dto.request.CreateClubPollRequest;
import com.vju.club.dto.request.UpdateClubPollStatusRequest;
import com.vju.club.dto.response.ClubPollResponse;
import com.vju.club.enums.ClubPollStatus;
import com.vju.club.security.Actor;

import java.util.List;
import java.util.UUID;

public interface ClubPollService {
    List<ClubPollResponse> list(Actor actor, UUID clubId, ClubPollStatus status, UUID departmentId);

    ClubPollResponse create(Actor actor, UUID clubId, CreateClubPollRequest request);

    ClubPollResponse vote(Actor actor, UUID clubId, UUID pollId, CastPollVoteRequest request);

    ClubPollResponse updateStatus(Actor actor, UUID clubId, UUID pollId, UpdateClubPollStatusRequest request);

    void delete(Actor actor, UUID clubId, UUID pollId);
}
