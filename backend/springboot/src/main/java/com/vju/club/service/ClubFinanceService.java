package com.vju.club.service;

import com.vju.club.dto.request.CreateFinanceTransactionRequest;
import com.vju.club.dto.request.UpdateFinanceStatusRequest;
import com.vju.club.dto.response.ClubFinanceSummaryResponse;
import com.vju.club.dto.response.ClubFinanceTransactionResponse;
import com.vju.club.dto.response.FinanceReceiptUploadResponse;
import com.vju.club.enums.FinanceTransactionStatus;
import com.vju.club.enums.FinanceTransactionType;
import com.vju.club.security.Actor;
import com.vju.club.storage.DocumentStorage;
import org.springframework.web.multipart.MultipartFile;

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

    FinanceReceiptUploadResponse uploadReceipt(Actor actor, UUID clubId, MultipartFile file);

    StoredReceipt openReceipt(Actor actor, UUID clubId, UUID txId);

    ClubFinanceTransactionResponse updateStatus(Actor actor, UUID clubId, UUID txId, UpdateFinanceStatusRequest request);

    void delete(Actor actor, UUID clubId, UUID txId);

    record StoredReceipt(DocumentStorage.StoredObject stored, String fileName, String contentType) { }
}
