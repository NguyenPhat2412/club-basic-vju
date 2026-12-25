package com.vju.club.dto.response;

public record FinanceReceiptUploadResponse(
        String receiptStorageKey,
        String fileName,
        String contentType,
        long sizeBytes
) {
}
