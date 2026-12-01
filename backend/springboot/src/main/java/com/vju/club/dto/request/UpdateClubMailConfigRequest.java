package com.vju.club.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateClubMailConfigRequest(
        @Size(max = 24) @Pattern(regexp = "SYSTEM_FALLBACK|CLUB_SMTP") String transportMode,
        @Size(max = 120) String fromName,
        @Email @Size(max = 320) String replyToEmail,
        @Size(max = 500) String signatureText,
        @Size(max = 24) @Pattern(regexp = "CRIMSON|SLATE|EMERALD|AMBER") String accentTone,
        Boolean showClubLogo,
        @Size(max = 255) String smtpHost,
        @Min(1) @Max(65535) Integer smtpPort,
        @Size(max = 320) String smtpUsername,
        @Size(max = 512) String smtpPassword,
        Boolean clearSmtpPassword,
        @Email @Size(max = 320) String smtpFromEmail,
        Boolean smtpStartTls,
        Boolean enabled) {
}
