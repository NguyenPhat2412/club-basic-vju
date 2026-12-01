package com.vju.club.service.mail;

import java.util.Map;
import java.util.UUID;

public record MailDispatchCommand(
        UUID clubId,
        String templateKey,
        UUID recipientUserId,
        String recipientEmail,
        String recipientName,
        Map<String, String> variables,
        boolean bypassUserPreference,
        boolean allowLocalRecipient,
        MailTemplateRenderer.TemplateContent draftOverride) {

    public static MailDispatchCommand of(
            UUID clubId,
            String templateKey,
            UUID recipientUserId,
            String recipientEmail,
            String recipientName,
            Map<String, String> variables) {
        return new MailDispatchCommand(
                clubId,
                templateKey,
                recipientUserId,
                recipientEmail,
                recipientName,
                variables,
                false,
                false,
                null);
    }

    public static MailDispatchCommand security(
            String templateKey,
            UUID recipientUserId,
            String recipientEmail,
            String recipientName,
            Map<String, String> variables) {
        return new MailDispatchCommand(
                null,
                templateKey,
                recipientUserId,
                recipientEmail,
                recipientName,
                variables,
                true,
                true,
                null);
    }
}
