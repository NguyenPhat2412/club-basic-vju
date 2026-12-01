package com.vju.club.service.mail;

import com.vju.club.entity.Club;
import com.vju.club.entity.ClubMailConfig;
import com.vju.club.entity.EmailDeliveryLog;
import com.vju.club.entity.SystemSettings;
import com.vju.club.repository.ClubMailConfigRepository;
import com.vju.club.repository.ClubRepository;
import com.vju.club.repository.SystemSettingsRepository;
import com.vju.club.security.TokenCryptoService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Resolves the effective SMTP transport for system-level or club-level email delivery.
 * Club SMTP overrides are decrypted via TokenCryptoService (AES-GCM); otherwise falls back to System SMTP
 * while preserving the club's display name and Reply-To email address.
 */
@Component
@Slf4j
@RequiredArgsConstructor
public class MailTransportResolver {
    private final SystemSettingsRepository settingsRepository;
    private final ClubMailConfigRepository clubMailConfigRepository;
    private final ClubRepository clubRepository;

    @Autowired(required = false)
    private TokenCryptoService tokenCryptoService;

    @Value("${app.mail.smtp-host:}")
    private String envSmtpHost = "";

    @Value("${app.mail.smtp-port:587}")
    private int envSmtpPort = 587;

    @Value("${app.mail.smtp-username:}")
    private String envSmtpUsername = "";

    @Value("${app.mail.smtp-password:}")
    private String envSmtpPassword = "";

    @Value("${app.mail.smtp-from-email:}")
    private String envSmtpFromEmail = "";

    @Value("${app.mail.smtp-from-name:VJU ClubHub}")
    private String envSmtpFromName = "VJU ClubHub";

    @Value("${app.mail.smtp-start-tls:true}")
    private boolean envSmtpStartTls = true;

    public record EffectiveTransport(
            String host,
            int port,
            String username,
            String password,
            String fromEmail,
            String fromName,
            String replyToEmail,
            boolean startTls,
            String transportSource,
            int otpExpiryMinutes,
            int otpMaxVerifyAttempts) {
        public boolean configured() {
            return host != null && !host.isBlank();
        }
    }

    public EffectiveTransport resolveSystem() {
        SystemSettings db = settingsRepository == null ? null : settingsRepository.findSingleton().orElse(null);
        int expiry = db != null ? db.getOtpExpiryMinutes() : 5;
        int maxAttempts = db != null ? db.getOtpMaxVerifyAttempts() : 5;

        if (db != null && db.getSmtpHost() != null && !db.getSmtpHost().isBlank()) {
            return new EffectiveTransport(
                    db.getSmtpHost().trim(),
                    db.getSmtpPort() > 0 ? db.getSmtpPort() : 587,
                    blankToNull(db.getSmtpUsername()),
                    firstNonBlank(db.getSmtpPassword(), envSmtpPassword, null),
                    firstNonBlank(db.getSmtpFromEmail(), db.getSmtpUsername(), envSmtpFromEmail),
                    firstNonBlank(db.getSmtpFromName(), "VJU ClubHub"),
                    null,
                    db.isSmtpStartTls(),
                    EmailDeliveryLog.SOURCE_SYSTEM_SMTP,
                    expiry,
                    maxAttempts);
        }

        return new EffectiveTransport(
                blankToNull(envSmtpHost),
                envSmtpPort > 0 ? envSmtpPort : 587,
                blankToNull(envSmtpUsername),
                blankToNull(envSmtpPassword),
                firstNonBlank(envSmtpFromEmail, envSmtpUsername, null),
                firstNonBlank(envSmtpFromName, "VJU ClubHub"),
                null,
                envSmtpStartTls,
                EmailDeliveryLog.SOURCE_SYSTEM_SMTP,
                expiry,
                maxAttempts);
    }

    public EffectiveTransport resolveForClub(UUID clubId) {
        if (clubId == null) {
            return resolveSystem();
        }
        Club club = clubRepository == null ? null : clubRepository.findById(clubId).orElse(null);
        ClubMailConfig config = clubMailConfigRepository == null
                ? null
                : clubMailConfigRepository.findByClub_Id(clubId).orElse(null);
        return resolveForClub(club, config);
    }

    public EffectiveTransport resolveForClub(Club club, ClubMailConfig config) {
        EffectiveTransport system = resolveSystem();
        String clubDisplayName = firstNonBlank(
                config == null ? null : config.getFromName(),
                club == null ? null : club.getName(),
                system.fromName(),
                "VJU ClubHub");
        String clubReplyTo = firstNonBlank(
                config == null ? null : config.getReplyToEmail(),
                club == null ? null : club.getContactEmail(),
                null);

        if (config != null
                && ClubMailConfig.MODE_CLUB_SMTP.equals(config.getTransportMode())
                && config.getSmtpHost() != null
                && !config.getSmtpHost().isBlank()) {
            String password = decryptPassword(config.getSmtpPasswordEncrypted());
            return new EffectiveTransport(
                    config.getSmtpHost().trim(),
                    config.getSmtpPort() > 0 ? config.getSmtpPort() : 587,
                    blankToNull(config.getSmtpUsername()),
                    password,
                    firstNonBlank(config.getSmtpFromEmail(), config.getSmtpUsername(), system.fromEmail()),
                    clubDisplayName,
                    clubReplyTo,
                    config.isSmtpStartTls(),
                    EmailDeliveryLog.SOURCE_CLUB_SMTP,
                    system.otpExpiryMinutes(),
                    system.otpMaxVerifyAttempts());
        }

        return new EffectiveTransport(
                system.host(),
                system.port(),
                system.username(),
                system.password(),
                system.fromEmail(),
                clubDisplayName,
                clubReplyTo,
                system.startTls(),
                EmailDeliveryLog.SOURCE_SYSTEM_SMTP,
                system.otpExpiryMinutes(),
                system.otpMaxVerifyAttempts());
    }

    public String encryptPassword(String plaintext) {
        if (plaintext == null || plaintext.isBlank()) {
            return null;
        }
        if (tokenCryptoService == null) {
            return plaintext;
        }
        return tokenCryptoService.encrypt(plaintext);
    }

    public String decryptPassword(String encrypted) {
        if (encrypted == null || encrypted.isBlank()) {
            return null;
        }
        if (tokenCryptoService == null) {
            return encrypted;
        }
        try {
            return tokenCryptoService.decrypt(encrypted);
        } catch (RuntimeException ex) {
            log.warn("Unable to decrypt club SMTP password; falling back to empty secret: {}", ex.getMessage());
            return null;
        }
    }

    private static String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    private static String firstNonBlank(String... candidates) {
        for (String c : candidates) {
            if (c != null && !c.isBlank()) {
                return c.trim();
            }
        }
        return null;
    }
}
