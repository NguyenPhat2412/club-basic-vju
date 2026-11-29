package com.vju.club.dto.response;

import java.io.Serializable;
import java.time.OffsetDateTime;

public record PublicSystemStatusResponse(
        boolean maintenanceMode,
        String maintenanceMessage,
        boolean announcementEnabled,
        String announcementMessage,
        String announcementTone,
        OffsetDateTime announcementExpiresAt,
        String supportChannelUrl,
        String supportChannelLabel,
        String supportContactEmail,
        int homeEventsMarqueeSecondsPerCard) implements Serializable {

    public PublicSystemStatusResponse(
            boolean maintenanceMode,
            String maintenanceMessage,
            boolean announcementEnabled,
            String announcementMessage,
            String announcementTone,
            OffsetDateTime announcementExpiresAt,
            String supportChannelUrl,
            String supportChannelLabel,
            String supportContactEmail) {
        this(maintenanceMode, maintenanceMessage, announcementEnabled, announcementMessage,
                announcementTone, announcementExpiresAt, supportChannelUrl, supportChannelLabel,
                supportContactEmail, 9);
    }

    public PublicSystemStatusResponse(
            boolean maintenanceMode,
            String maintenanceMessage,
            boolean announcementEnabled,
            String announcementMessage,
            String announcementTone,
            OffsetDateTime announcementExpiresAt) {
        this(maintenanceMode, maintenanceMessage, announcementEnabled, announcementMessage,
                announcementTone, announcementExpiresAt, null, null, null, 9);
    }
}
