package com.vju.club.service;

import java.util.List;

public interface TelegramAlertService {
    record InlineButton(String text, String callbackData) {}

    record WebhookStatus(
            boolean configured,
            boolean interactiveEnabled,
            String url,
            int pendingUpdateCount,
            String lastErrorMessage) {}

    /** Sends an immediate synchronous test message to verify bot token and chat ID. */
    void sendTestMessage(String triggeredByEmail, String ipAddress);

    /** Sends an asynchronous operational/security alert with per-key cooldown deduplication. */
    void sendAlertAsync(String dedupeKey, String title, String htmlBody);

    /** Sends an asynchronous alert with optional Telegram inline keyboard buttons. */
    void sendInteractiveAlertAsync(
            String dedupeKey,
            String title,
            String htmlBody,
            List<List<InlineButton>> keyboard);

    /** Sends a direct HTML reply message (used by interactive admin bot commands). */
    void sendDirectMessage(String chatId, String threadId, String htmlText, List<List<InlineButton>> keyboard);

    /** Updates an existing bot message (text and/or inline keyboard) after a callback button action. */
    void editMessage(String chatId, long messageId, String htmlText, List<List<InlineButton>> keyboard);

    /** Acknowledges a Telegram callback_query so the client button stops spinning. */
    void answerCallback(String callbackQueryId, String text, boolean showAlert);

    /** Registers webhook URL + secret token + slash command menu on Telegram Bot API. */
    WebhookStatus registerWebhook(String webhookUrl, String secretToken);

    /** Removes the configured Telegram webhook. */
    void deleteWebhook();

    /** Queries current webhook registration status from Telegram Bot API. */
    WebhookStatus inspectWebhook();
}
