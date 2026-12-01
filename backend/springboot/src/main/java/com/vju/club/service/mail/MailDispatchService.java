package com.vju.club.service.mail;

import com.vju.club.entity.Club;
import com.vju.club.entity.ClubMailConfig;
import com.vju.club.entity.EmailDeliveryLog;

import java.util.Map;
import java.util.UUID;

public interface MailDispatchService {
    boolean isMailConfigured(UUID clubId);

    MailTemplateRenderer.RenderedMail renderPreview(
            String templateKey,
            UUID clubId,
            MailTemplateRenderer.TemplateContent draftOverride,
            Map<String, String> sampleOverrides);

    EmailDeliveryLog dispatchSync(MailDispatchCommand command);

    void dispatchAsync(MailDispatchCommand command);

    EmailDeliveryLog retryDelivery(EmailDeliveryLog existingLog);

    void sendDirectSmtpTest(MailTransportResolver.EffectiveTransport transport, String recipientEmail, String label);

    MailTemplateRenderer.BrandProfile resolveBrandProfile(Club club, ClubMailConfig config);
}
