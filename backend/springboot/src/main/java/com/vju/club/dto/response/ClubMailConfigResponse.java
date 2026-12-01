package com.vju.club.dto.response;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ClubMailConfigResponse(
        UUID clubId,
        String clubName,
        String transportMode,
        String fromName,
        String replyToEmail,
        String signatureText,
        String accentTone,
        boolean showClubLogo,
        String smtpHost,
        int smtpPort,
        String smtpUsername,
        boolean smtpPasswordConfigured,
        String smtpFromEmail,
        boolean smtpStartTls,
        boolean enabled,
        boolean systemSmtpReady,
        String effectiveTransportSource,
        OffsetDateTime updatedAt) {
}
