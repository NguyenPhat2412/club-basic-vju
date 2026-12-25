package com.vju.club.dto;

import jakarta.validation.constraints.Size;

public final class TelegramWebhookDtos {
    private TelegramWebhookDtos() {}

    public record RegisterTelegramWebhookRequest(
            @Size(max = 500) String publicBaseUrl,
            Boolean rotateSecret) {}

    public record TelegramWebhookStatusResponse(
            boolean configured,
            boolean interactiveEnabled,
            String url,
            int pendingUpdateCount,
            String lastErrorMessage) {}
}
