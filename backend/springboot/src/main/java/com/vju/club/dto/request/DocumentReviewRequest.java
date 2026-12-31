package com.vju.club.dto.request;

import com.vju.club.common.DocumentConstants;
import jakarta.validation.constraints.Size;

public record DocumentReviewRequest(
        boolean approved,
        @Size(max = DocumentConstants.MAX_DOCUMENT_NUMBER_LENGTH) String documentNumber,
        @Size(max = DocumentConstants.MAX_REVIEW_NOTE_LENGTH) String reviewNote) { }
