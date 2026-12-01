package com.vju.club.service;

import com.vju.club.dto.request.CreateFinanceTransactionRequest;
import com.vju.club.dto.request.UpdateFinanceStatusRequest;
import com.vju.club.dto.response.ClubFinanceSummaryResponse;
import com.vju.club.dto.response.ClubFinanceTransactionResponse;
import com.vju.club.enums.FinanceTransactionStatus;
import com.vju.club.enums.FinanceTransactionType;
import com.vju.club.security.Actor;

import java.util.UUID;

public interface ClubFinanceService {
    ClubFinanceSummaryResponse list(
            Actor actor,
            UUID clubId,
            FinanceTransactionType txType,
            FinanceTransactionStatus status,
            UUID eventId,
            String search
    );

    ClubFinanceTransactionResponse create(Actor actor, UUID clubId, CreateFinanceTransactionRequest request);

    ClubFinanceTransactionResponse updateStatus(Actor actor, UUID clubId, UUID txId, UpdateFinanceStatusRequest request);

    void delete(Actor actor, UUID clubId, UUID txId);
}
