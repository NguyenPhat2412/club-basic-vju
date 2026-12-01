package com.vju.club.dto.request;

import jakarta.validation.constraints.Size;

import java.util.Map;

public record PreviewEmailTemplateRequest(
        @Size(max = 255) String subjectTemplate,
        @Size(max = 80) String badgeLabel,
        @Size(max = 200) String headingTemplate,
        @Size(max = 200) String greetingTemplate,
        @Size(max = 8000) String bodyTemplate,
        @Size(max = 80) String ctaLabel,
        @Size(max = 500) String ctaUrlTemplate,
        @Size(max = 400) String footerNote,
        @Size(max = 30) Map<@Size(max = 64) String, @Size(max = 500) String> sampleVariables) {
}
