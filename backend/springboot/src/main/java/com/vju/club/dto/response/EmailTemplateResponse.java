package com.vju.club.dto.response;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record EmailTemplateResponse(
        String templateKey,
        String scope,
        String category,
        String displayName,
        String description,
        String layoutVariant,
        boolean sensitive,
        UUID clubId,
        boolean customized,
        boolean enabled,
        String subjectTemplate,
        String badgeLabel,
        String headingTemplate,
        String greetingTemplate,
        String bodyTemplate,
        String ctaLabel,
        String ctaUrlTemplate,
        String footerNote,
        List<EmailTemplateVariableResponse> variables,
        OffsetDateTime updatedAt) {
}
