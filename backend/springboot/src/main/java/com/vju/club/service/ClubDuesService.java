package com.vju.club.service;

import com.vju.club.dto.request.CreateDuesCycleRequest;
import com.vju.club.dto.response.ClubDuesCycleResponse;
import com.vju.club.dto.response.ClubDuesPaymentResponse;
import com.vju.club.dto.response.DuesRemindResponse;
import com.vju.club.security.Actor;

import java.util.List;
import java.util.UUID;

public interface ClubDuesService {
    List<ClubDuesCycleResponse> listCycles(Actor actor, UUID clubId);

    ClubDuesCycleResponse createCycle(Actor actor, UUID clubId, CreateDuesCycleRequest request);

    List<ClubDuesPaymentResponse> listPayments(Actor actor, UUID clubId, UUID cycleId);

    ClubDuesPaymentResponse markPaid(Actor actor, UUID clubId, UUID cycleId, UUID paymentId);

    DuesRemindResponse remindUnpaid(Actor actor, UUID clubId, UUID cycleId);
}
