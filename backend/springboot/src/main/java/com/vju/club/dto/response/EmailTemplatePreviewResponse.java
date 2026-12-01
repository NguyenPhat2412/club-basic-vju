package com.vju.club.dto.response;

public record EmailTemplatePreviewResponse(
        String templateKey,
        String subject,
        String html,
        String plainText) {
}
