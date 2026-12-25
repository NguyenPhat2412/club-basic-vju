package com.vju.club.service;

import com.vju.club.dto.TelegramWebhookDtos.RegisterTelegramWebhookRequest;
import com.vju.club.dto.TelegramWebhookDtos.TelegramWebhookStatusResponse;
import com.vju.club.security.Actor;

import java.util.Map;

public interface TelegramAdminBotService {
    void handleWebhookUpdate(String secretTokenHeader, Map<String, Object> update);

    TelegramWebhookStatusResponse registerWebhook(Actor actor, RegisterTelegramWebhookRequest request, String requestOrigin);

    void deleteWebhook(Actor actor);

    TelegramWebhookStatusResponse inspectWebhook(Actor actor);
}
