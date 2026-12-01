package com.vju.club.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateEmailTemplateRequest(
        Boolean enabled,
        @NotBlank @Size(max = 255) String subjectTemplate,
        @Size(max = 80) String badgeLabel,
        @NotBlank @Size(max = 200) String headingTemplate,
        @Size(max = 200) String greetingTemplate,
        @NotBlank @Size(max = 8000) String bodyTemplate,
        @Size(max = 80) String ctaLabel,
        @Size(max = 500) String ctaUrlTemplate,
        @Size(max = 400) String footerNote) {
}
